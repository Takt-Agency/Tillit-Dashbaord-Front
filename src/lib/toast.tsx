import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import s from '@/components/ui/ui.module.css';
import Icon from '@/components/ui/Icon';

type Toast = { id: number; text: string; error?: boolean };
type Notify = (text: string, error?: boolean) => void;
const ToastContext = createContext<Notify>(() => {});

/** Short confirmations at the bottom of the screen. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const next = useRef(0);
  const notify = useCallback<Notify>((text, error) => {
    const id = ++next.current;
    setList((l) => [...l.slice(-2), { id, text, error }]);
    window.setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), error ? 7000 : 4000);
  }, []);
  const value = useMemo(() => notify, [notify]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className={s.toasts} role="status" aria-live="polite">
        {list.map((t) => (
          <p key={t.id} className={`${s.toast} ${t.error ? s.toastError : ''}`}>
            <Icon name={t.error ? 'alert' : 'check'} size={18} />
            {t.text}
          </p>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/** Runs an action: busy while it lasts, a confirmation when it is done, the reason when it fails. */
export function useAction() {
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async <T,>(action: () => Promise<T>, done?: string | ((result: T) => string)) => {
      setBusy(true);
      try {
        const result = await action();
        if (done) notify(typeof done === 'string' ? done : done(result));
        return true;
      } catch (e) {
        notify((e as Error).message, true);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [notify],
  );
  return { busy, run };
}
