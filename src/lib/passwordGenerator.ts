export type SlotType = 'any' | 'abc' | 'ABC' | '123' | '!@#';
export type Algorithm = 'Legacy' | 'Enhanced';

export interface GenerateOptions {
  length: number;
  algorithm: Algorithm;
  uppercase: boolean;
  specialChars: boolean;
  specialCharSet: string;
  slotTypes: SlotType[];
}

const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';

function buildPool(slotType: SlotType, opts: GenerateOptions): string {
  // Special chars are sorted for determinism
  const special = [...opts.specialCharSet].sort().join('');
  switch (slotType) {
    case 'abc':
      return LOWER;
    case 'ABC':
      return opts.uppercase ? UPPER : LOWER;
    case '123':
      return DIGITS;
    case '!@#':
      return opts.specialChars && special.length > 0 ? special : DIGITS;
    case 'any': {
      let p = LOWER;
      if (opts.uppercase) p += UPPER;
      p += DIGITS;
      if (opts.specialChars && special.length > 0) p += special;
      return p;
    }
  }
}

export async function generatePassword(
  serviceName: string,
  code: string,
  opts: GenerateOptions
): Promise<string> {
  // Sort special char set so character order never affects output
  const sortedSpecial = [...opts.specialCharSet].sort().join('');
  const slots = opts.slotTypes.slice(0, opts.length);

  // All options are included in the hash input for determinism
  const input = [
    serviceName,
    code,
    String(opts.length),
    opts.uppercase ? '1' : '0',
    opts.specialChars ? '1' : '0',
    sortedSpecial,
    slots.join(','),
  ].join('\x00');

  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  const bytes = new Uint8Array(buf);

  return Array.from({ length: opts.length }, (_, i) => {
    const pool = buildPool(slots[i] ?? 'any', opts);
    return pool[bytes[i] % pool.length];
  }).join('');
}
