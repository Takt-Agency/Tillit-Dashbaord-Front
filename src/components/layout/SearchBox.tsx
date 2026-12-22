import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import s from './AppLayout.module.css';
import Icon, { type IconName } from '@/components/ui/Icon';
import { useAsync, useDebounced } from '@/lib/useAsync';
import { search, type Hit } from '@/services/api';

const KIND: Record<Hit['kind'], { icon: IconName; label: string }> = {
  user: { icon: 'users', label: 'Utilisateur' },
  loan: { icon: 'loan', label: 'Prêt' },
  ticket: { icon: 'chat', label: 'Demande' },
};

/** Finds a person, a loan or a request from any page. "/" jumps to it, the arrows choose. */
export default function SearchBox() {
  const navigate = useNavigate();
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const query = useDebounced(q, 150);
  const { data: hits = [] } = useAsync(() => search(query), [query]);
  const shown = open && q.trim().length >= 2;

  useEffect(() => setActive(0), [hits]);
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== '/' || e.ctrlKey || e.metaKey || el.closest('input, textarea, select, dialog')) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const go = (hit: Hit | undefined) => {
    if (!hit) return;
    setOpen(false);
    setQ('');
    input.current?.blur();
    navigate(hit.to);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (hits.length) setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length);
    } else if (e.key === 'Enter') go(hits[active]);
    else if (e.key === 'Escape') {
      setOpen(false);
      input.current?.blur();
    }
  };

  return (
    <div className={s.search} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Icon name="search" size={18} />
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label="Rechercher une personne, un prêt ou une demande"
        aria-expanded={shown}
        aria-controls={listId}
        aria-activedescendant={shown && hits[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder="Une personne, un prêt, une demande"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      <kbd>/</kbd>
      {shown && (
        <div className={s.panel}>
          <ul id={listId} role="listbox" aria-label="Résultats">
            {hits.map((h, i) => (
              <li
                key={h.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={`${s.hit} ${i === active ? s.hitOn : ''}`}
                onMouseEnter={() => setActive(i)}
                // before the field loses focus and closes the list
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(h);
                }}
              >
                <span className={s.hitIcon}>
                  <Icon name={KIND[h.kind].icon} size={17} />
                </span>
                <span className={s.hitText}>
                  <strong>{h.title}</strong>
                  <small>{h.text}</small>
                </span>
                <small>{KIND[h.kind].label}</small>
              </li>
            ))}
          </ul>
          {hits.length === 0 && query === q && <p className={s.panelEmpty}>Rien ne correspond à « {q} ».</p>}
        </div>
      )}
    </div>
  );
}
