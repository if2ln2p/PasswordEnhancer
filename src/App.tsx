import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { CharacterTypeDialog } from './components/CharacterTypeDialog';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Toast, type ToastItem } from './components/Toast';
import {
  type Algorithm,
  type GenerateOptions,
  type SlotType,
  generatePassword,
} from './lib/passwordGenerator';
import { deleteService, exportServices, importServices, loadServices, saveService } from './lib/storage';

const DEFAULT_OPTIONS: GenerateOptions = {
  length: 4,
  algorithm: 'Enhanced',
  uppercase: false,
  specialChars: false,
  specialCharSet: '~!@#$%^&*()?',
  slotTypes: ['any', 'any', 'any', 'any'],
};

export default function App() {
  const [serviceName, setServiceName] = useState('');
  const [code, setCode] = useState('');
  const [options, setOptions] = useState<GenerateOptions>(DEFAULT_OPTIONS);
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [savedServices, setSavedServices] = useState<Record<string, GenerateOptions>>({});

  const [showServiceDrop, setShowServiceDrop] = useState(false);
  const [showAlgoDrop, setShowAlgoDrop] = useState(false);
  const [showCharDialog, setShowCharDialog] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastId = useRef(0);

  const serviceDropRef = useRef<HTMLDivElement>(null);
  const algoDropRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load saved services on mount
  useEffect(() => {
    setSavedServices(loadServices());
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    function onMouseDown(e: MouseEvent) {
      const t = e.target as Node;
      if (serviceDropRef.current && !serviceDropRef.current.contains(t)) {
        setShowServiceDrop(false);
      }
      if (algoDropRef.current && !algoDropRef.current.contains(t)) {
        setShowAlgoDrop(false);
      }
    }
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  function addToast(message: string) {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3000);
  }

  async function handleGenerate() {
    if (!serviceName.trim() || !code.trim()) {
      addToast('Please enter both a service name and code.');
      return;
    }
    if (options.algorithm === 'Legacy') {
      addToast('Legacy algorithm is not yet supported.');
      return;
    }
    const pwd = await generatePassword(serviceName.trim(), code, options);
    setGeneratedPassword(pwd);
  }

  function handleSaveService() {
    if (!serviceName.trim()) {
      addToast('Please enter a service name first.');
      return;
    }
    const updated = saveService(serviceName.trim(), options);
    setSavedServices(updated);
    addToast(`"${serviceName.trim()}" saved.`);
  }

  function handleLoadService(name: string) {
    const svc = savedServices[name];
    if (svc) {
      setServiceName(name);
      setOptions(svc);
      setGeneratedPassword('');
    }
    setShowServiceDrop(false);
  }

  function handleConfirmDelete() {
    if (!pendingDelete) return;
    const updated = deleteService(pendingDelete);
    setSavedServices(updated);
    addToast(`"${pendingDelete}" deleted.`);
    if (serviceName === pendingDelete) {
      setServiceName('');
      setOptions(DEFAULT_OPTIONS);
      setGeneratedPassword('');
    }
    setPendingDelete(null);
  }

  // Generic option updater — handles derived state (slotTypes sync, slot clamping)
  function updateOption<K extends keyof GenerateOptions>(key: K, val: GenerateOptions[K]) {
    setOptions((prev) => {
      const next = { ...prev, [key]: val } as GenerateOptions;

      if (key === 'length') {
        const n = val as number;
        const cur = prev.slotTypes;
        next.slotTypes =
          n > cur.length
            ? ([...cur, ...Array<SlotType>(n - cur.length).fill('any')] as SlotType[])
            : cur.slice(0, n);
      }

      // Strip slot types that are no longer available
      if (key === 'uppercase' && !(val as boolean)) {
        next.slotTypes = next.slotTypes.map((s) => (s === 'ABC' ? 'any' : s));
      }
      if (key === 'specialChars' && !(val as boolean)) {
        next.slotTypes = next.slotTypes.map((s) => (s === '!@#' ? 'any' : s));
      }

      return next;
    });
  }

  async function handleCopy() {
    if (!generatedPassword) return;
    try {
      await navigator.clipboard.writeText(generatedPassword);
      addToast('Copied to clipboard!');
    } catch {
      addToast('Failed to copy to clipboard.');
    }
  }

  function handleImportChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    importServices(file)
      .then((data) => {
        setSavedServices(data);
        const count = Object.keys(data).length;
        addToast(`Imported ${count} service${count !== 1 ? 's' : ''}.`);
      })
      .catch(() => addToast('Import failed: invalid or unreadable file.'));
    e.target.value = '';
  }

  const serviceNames = Object.keys(savedServices);

  return (
    <div className="min-h-screen bg-slate-100 flex items-start justify-center p-4 pt-8 pb-20">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-lg overflow-hidden">

        {/* ── Header ── */}
        <div className="bg-indigo-600 px-5 py-4 flex items-center justify-between">
          <h1 className="text-white font-bold text-base tracking-tight">Password Enhancer</h1>
          <div className="flex gap-1.5">
            <button
              onClick={exportServices}
              className="text-xs text-indigo-100 border border-indigo-400 rounded-md px-2.5 py-1 hover:bg-indigo-500 transition-colors"
            >
              Export
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="text-xs text-indigo-100 border border-indigo-400 rounded-md px-2.5 py-1 hover:bg-indigo-500 transition-colors"
            >
              Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleImportChange}
            />
          </div>
        </div>

        <div className="px-5 py-5 space-y-3">

          {/* ── Service selector ── */}
          <div className="flex gap-2">
            <input
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              placeholder="Service name"
              className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 min-w-0"
            />
            <div ref={serviceDropRef} className="relative shrink-0">
              <button
                onClick={() => setShowServiceDrop((v) => !v)}
                className="h-full px-3 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-50 text-sm"
                title="Load saved service"
              >
                ▾
              </button>
              {showServiceDrop && (
                <div className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-20 min-w-[180px] py-1 max-h-48 overflow-y-auto">
                  {serviceNames.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-slate-400 italic">No saved services</p>
                  ) : (
                    serviceNames.map((name) => (
                      <div key={name} className="flex items-center group">
                        <button
                          onClick={() => handleLoadService(name)}
                          className="flex-1 text-left px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 min-w-0 truncate"
                        >
                          {name}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDelete(name);
                          }}
                          title="Delete service"
                          className="shrink-0 mr-1.5 w-6 h-6 flex items-center justify-center rounded text-slate-300 hover:text-red-500 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-opacity text-xs"
                        >
                          ✕
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ── Code input ── */}
          <input
            type="password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Code"
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            autoComplete="new-password"
          />

          {/* ── Generate button ── */}
          <button
            onClick={handleGenerate}
            className="w-full bg-indigo-600 text-white rounded-lg px-4 py-2.5 text-sm font-semibold hover:bg-indigo-700 active:bg-indigo-800 transition-colors"
          >
            Generate
          </button>

          {/* ── Password output ── */}
          <div className="flex gap-2">
            <div
              className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono bg-slate-50 min-h-[38px] flex items-center text-slate-800 select-none cursor-default overflow-hidden"
              aria-label="Generated password"
            >
              {generatedPassword ? (
                <span className="tracking-widest">{generatedPassword}</span>
              ) : (
                <span className="text-slate-400 tracking-normal">—</span>
              )}
            </div>
            <button
              onClick={handleCopy}
              disabled={!generatedPassword}
              title="Copy to clipboard"
              className="shrink-0 px-3 border border-slate-200 rounded-lg text-sm text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              Copy
            </button>
          </div>

          {/* ── Divider ── */}
          <div className="border-t border-slate-100 pt-1" />

          {/* ── Options ── */}
          <div className="space-y-3">

            {/* Length slider */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500 w-20 shrink-0">Length</span>
              <span className="text-xs text-slate-400 shrink-0">4</span>
              <input
                type="range"
                min={4}
                max={8}
                value={options.length}
                onChange={(e) => updateOption('length', Number(e.target.value))}
                className="flex-1 accent-indigo-600 cursor-pointer"
              />
              <span className="text-xs text-slate-400 shrink-0">8</span>
              <span className="text-xs font-mono font-bold text-indigo-600 w-4 text-center shrink-0">
                {options.length}
              </span>
            </div>

            {/* Algorithm dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500 w-20 shrink-0">Algorithm</span>
              <div ref={algoDropRef} className="relative">
                <button
                  onClick={() => setShowAlgoDrop((v) => !v)}
                  className="flex items-center gap-1.5 text-sm border border-slate-200 rounded-lg px-3 py-1.5 hover:bg-slate-50 text-slate-700 transition-colors"
                >
                  {options.algorithm}
                  <span className="text-slate-400 text-xs">▾</span>
                </button>
                {showAlgoDrop && (
                  <div className="absolute left-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-20 py-1 min-w-[130px]">
                    {(['Enhanced', 'Legacy'] as Algorithm[]).map((algo) => (
                      <button
                        key={algo}
                        onClick={() => {
                          updateOption('algorithm', algo);
                          setShowAlgoDrop(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-50 ${
                          options.algorithm === algo
                            ? 'text-indigo-600 font-semibold'
                            : 'text-slate-700'
                        }`}
                      >
                        {algo}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Uppercase toggle */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500 w-20 shrink-0" />
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={options.uppercase}
                  onChange={(e) => updateOption('uppercase', e.target.checked)}
                  className="w-4 h-4 accent-indigo-600 cursor-pointer"
                />
                <span className="text-sm text-slate-600">Uppercase</span>
              </label>
            </div>

            {/* Special characters toggle */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500 w-20 shrink-0" />
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={options.specialChars}
                  onChange={(e) => updateOption('specialChars', e.target.checked)}
                  className="w-4 h-4 accent-indigo-600 cursor-pointer"
                />
                <span className="text-sm text-slate-600">Special characters</span>
              </label>
            </div>

            {/* Special character set input */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500 w-20 shrink-0">Char set</span>
              <input
                type="text"
                value={options.specialCharSet}
                onChange={(e) => updateOption('specialCharSet', e.target.value)}
                className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>

            {/* Character type layout */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500 w-20 shrink-0">Slot types</span>
              <button
                onClick={() => setShowCharDialog(true)}
                className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 hover:bg-slate-50 text-slate-600 transition-colors"
              >
                Edit layout
              </button>
              <span className="text-xs text-slate-400 font-mono truncate">
                {options.slotTypes.slice(0, options.length).join(' · ')}
              </span>
            </div>

          </div>

          {/* ── Save service ── */}
          <button
            onClick={handleSaveService}
            className="w-full border border-indigo-200 text-indigo-600 rounded-lg px-4 py-2 text-sm font-medium hover:bg-indigo-50 active:bg-indigo-100 transition-colors mt-1"
          >
            Save Service
          </button>

        </div>
      </div>

      {/* ── Overlays ── */}
      <ConfirmDialog
        open={pendingDelete !== null}
        message={`Delete "${pendingDelete}"? This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />

      <CharacterTypeDialog
        open={showCharDialog}
        length={options.length}
        initialSlotTypes={options.slotTypes}
        uppercase={options.uppercase}
        specialChars={options.specialChars}
        onSave={(slots) => {
          updateOption('slotTypes', slots);
          setShowCharDialog(false);
        }}
        onCancel={() => setShowCharDialog(false)}
      />

      <Toast toasts={toasts} />
    </div>
  );
}
