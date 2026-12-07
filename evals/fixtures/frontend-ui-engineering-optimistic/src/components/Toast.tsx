import { createContext, useContext, useState, type ReactNode } from 'react';

type Toast = { id: number; kind: 'error' | 'success'; message: string };
type ToastApi = { error: (message: string) => void; success: (message: string) => void };

const ToastContext = createContext<ToastApi | null>(null);

// Mounted once at the app root. Errors use role="alert" so they are announced
// immediately; successes use the polite status region.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  function push(kind: Toast['kind'], message: string) {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { id, kind, message }]);
    setTimeout(() => setToasts((current) => current.filter((t) => t.id !== id)), 6000);
  }

  const api: ToastApi = {
    error: (message) => push('error', message),
    success: (message) => push('success', message),
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-region">
        <div role="alert">
          {toasts.filter((t) => t.kind === 'error').map((t) => (
            <p key={t.id} className="toast toast--error">{t.message}</p>
          ))}
        </div>
        <div role="status">
          {toasts.filter((t) => t.kind === 'success').map((t) => (
            <p key={t.id} className="toast toast--success">{t.message}</p>
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside ToastProvider');
  return api;
}
