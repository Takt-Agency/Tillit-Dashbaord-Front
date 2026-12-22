import { useEffect, useRef, type ReactNode } from 'react';
import s from './ui.module.css';
import { IconButton } from './Kit';

/** A window over the page, on the browser's own <dialog>: focus stays inside, Escape closes it. */
export default function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={s.dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // a press on the backdrop lands on the dialog itself, not on its content
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={s.dialogBody}>
        <div className={s.dialogHead}>
          <h2>{title}</h2>
          <IconButton icon="close" label="Fermer" onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>
  );
}

export const DialogText = ({ children }: { children: ReactNode }) => <div className={s.dialogText}>{children}</div>;
export const DialogActions = ({ children }: { children: ReactNode }) => <div className={s.dialogActions}>{children}</div>;
