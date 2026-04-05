import { ToastItem } from '../types';

interface Props {
  toasts: ToastItem[];
  onRemove: (id: string) => void;
}

const borderColor: Record<ToastItem['type'], string> = {
  info:    'border-blue-500/50 bg-blue-950/90',
  success: 'border-green-500/50 bg-green-950/90',
  warning: 'border-amber-500/50 bg-amber-950/90',
  error:   'border-red-500/50 bg-red-950/90',
};

const titleColor: Record<ToastItem['type'], string> = {
  info:    'text-blue-300',
  success: 'text-green-300',
  warning: 'text-amber-300',
  error:   'text-red-300',
};

const indicator: Record<ToastItem['type'], string> = {
  info:    'bg-blue-500',
  success: 'bg-green-500',
  warning: 'bg-amber-500',
  error:   'bg-red-500',
};

export default function ToastContainer({ toasts, onRemove }: Props) {
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map(toast => (
        <div
          key={toast.id}
          style={{ animation: 'slideIn 0.2s ease-out' }}
          className={`pointer-events-auto border rounded-xl p-4 shadow-2xl backdrop-blur-md
            flex gap-3 items-start ${borderColor[toast.type]}`}
        >
          <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${indicator[toast.type]}`} />
          <div className="flex-1 min-w-0">
            <p className={`font-semibold text-sm ${titleColor[toast.type]}`}>{toast.title}</p>
            <p className="text-gray-300 text-xs mt-0.5 leading-relaxed">{toast.message}</p>
            {toast.action && (
              <button
                onClick={toast.action.onClick}
                className="mt-2 px-3 py-1 bg-white/10 hover:bg-white/20 text-white text-xs
                  rounded-lg font-semibold transition-colors border border-white/20"
              >
                {toast.action.label}
              </button>
            )}
          </div>
          <button
            onClick={() => onRemove(toast.id)}
            className="text-gray-500 hover:text-gray-300 text-lg leading-none shrink-0 -mt-0.5"
          >
            x
          </button>
        </div>
      ))}
    </div>
  );
}
