import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import s from './AppLayout.module.css';
import Icon from '@/components/ui/Icon';
import { formatRelative } from '@/lib/format';
import { useAsync } from '@/lib/useAsync';
import { getAlerts } from '@/services/api';

const KEY = 'tillit-dashboard-alerts-seen';
const readSeen = () => {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
};

/** The bell: what just arrived for the team. Opening it marks everything as seen. */
export default function Alerts({ changes }: { changes: number }) {
  const location = useLocation();
  const { data = [] } = useAsync(getAlerts, [location.key, changes]);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(readSeen);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const unread = data.filter((a) => a.at > seen).length;

  const close = () => {
    setOpen(false);
    const latest = data[0]?.at ?? seen;
    setSeen(latest);
    try {
      localStorage.setItem(KEY, latest);
    } catch {
      /* the dot simply comes back at the next visit */
    }
  };

  useEffect(() => setOpen(false), [location.key]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => !box.current?.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close();
      button.current?.focus();
    };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', onKey);
    };
  });

  return (
    <div className={s.alerts} ref={box}>
      <button
        ref={button}
        type="button"
        className={s.bell}
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} nouvelles` : 'Notifications'}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Icon name="bell" size={20} />
        {unread > 0 && <span className={s.bellDot} />}
      </button>
      {open && (
        <div className={`${s.panel} ${s.panelRight}`}>
          <p className={s.panelTitle}>Notifications</p>
          {data.length === 0 && <p className={s.panelEmpty}>Rien de nouveau.</p>}
          <ul>
            {data.map((a) => (
              <li key={a.id}>
                <Link to={a.to} className={s.hit} onClick={close}>
                  <span className={`${s.alertDot} ${s[`alert-${a.tone}`]}`} />
                  <span className={s.hitText}>
                    <strong>{a.title}</strong>
                    <small>{a.text}</small>
                  </span>
                  <small>{a.at > seen ? <b>{formatRelative(a.at)}</b> : formatRelative(a.at)}</small>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
