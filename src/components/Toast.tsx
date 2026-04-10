export interface ToastItem {
  id: number;
  message: string;
}

export function Toast({ toasts }: { toasts: ToastItem[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-5 right-5 flex flex-col gap-2 z-50 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="bg-slate-800 text-white text-sm px-4 py-2.5 rounded-lg shadow-xl max-w-xs"
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
