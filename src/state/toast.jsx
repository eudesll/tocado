/* toast.jsx — Avisos curtos, com ação opcional (ex.: "Desfazer"). */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const seq = useRef(0);

  const hide = useCallback(() => setToast(null), []);

  const show = useCallback(
    (message, options = {}) => {
      clearTimeout(timer.current);
      seq.current++;
      setToast({ id: seq.current, message, action: options.action || null });
      timer.current = setTimeout(hide, options.duration || 3600);
    },
    [hide]
  );

  const value = useMemo(() => ({ show, hide }), [show, hide]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-host" role="status" aria-live="polite" aria-atomic="true">
        {toast && (
          <div className="toast" key={toast.id}>
            <span>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  hide();
                  toast.action.run();
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast fora do ToastProvider');
  return ctx;
}
