import type { GenerateOptions } from './passwordGenerator';

const STORAGE_KEY = 'password-enhancer-services';

export function loadServices(): Record<string, GenerateOptions> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, GenerateOptions>) : {};
  } catch {
    return {};
  }
}

export function saveService(
  name: string,
  opts: GenerateOptions
): Record<string, GenerateOptions> {
  const all = loadServices();
  all[name] = opts;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  return all;
}

export function deleteService(name: string): Record<string, GenerateOptions> {
  const all = loadServices();
  delete all[name];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  return all;
}

export function exportServices(): void {
  const data = loadServices();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'password-enhancer-export.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function importServices(file: File): Promise<Record<string, GenerateOptions>> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target!.result as string) as Record<string, GenerateOptions>;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        resolve(data);
      } catch {
        reject(new Error('Invalid JSON file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}
