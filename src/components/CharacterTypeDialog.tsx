import { useEffect, useState } from 'react';
import type { SlotType } from '../lib/passwordGenerator';

interface Props {
  open: boolean;
  length: number;
  initialSlotTypes: SlotType[];
  uppercase: boolean;
  specialChars: boolean;
  onSave: (slots: SlotType[]) => void;
  onCancel: () => void;
}

function getAvailableTypes(uppercase: boolean, specialChars: boolean): SlotType[] {
  const types: SlotType[] = ['any', 'abc'];
  if (uppercase) types.push('ABC');
  types.push('123');
  if (specialChars) types.push('!@#');
  return types;
}

export function CharacterTypeDialog({
  open,
  length,
  initialSlotTypes,
  uppercase,
  specialChars,
  onSave,
  onCancel,
}: Props) {
  const [slots, setSlots] = useState<SlotType[]>([]);

  // Re-initialize internal state every time the dialog opens
  useEffect(() => {
    if (open) {
      setSlots(Array.from({ length }, (_, i) => initialSlotTypes[i] ?? 'any'));
    }
  }, [open, length, initialSlotTypes]);

  if (!open) return null;

  const available = getAvailableTypes(uppercase, specialChars);

  function cycle(i: number, dir: 1 | -1) {
    setSlots((prev) => {
      const cur = prev[i];
      const idx = available.indexOf(cur);
      const safeIdx = idx === -1 ? 0 : idx;
      const next = (safeIdx + dir + available.length) % available.length;
      return prev.map((s, j) => (j === i ? available[next] : s));
    });
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-40 px-4">
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md">
        <p className="text-sm font-semibold text-slate-700 mb-5">Character Type Layout</p>

        <div className="flex gap-2 justify-center flex-wrap mb-6">
          {slots.map((type, i) => (
            <div key={i} className="flex flex-col items-center gap-0.5">
              <button
                onClick={() => cycle(i, -1)}
                className="w-10 h-7 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded text-xs leading-none"
                aria-label="Previous type"
              >
                ▲
              </button>
              <div className="w-10 h-9 flex items-center justify-center text-xs font-mono font-bold bg-slate-100 rounded text-slate-700 select-none">
                {type}
              </div>
              <button
                onClick={() => cycle(i, 1)}
                className="w-10 h-7 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded text-xs leading-none"
                aria-label="Next type"
              >
                ▼
              </button>
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg font-medium"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(slots)}
            className="px-4 py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg font-medium"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
