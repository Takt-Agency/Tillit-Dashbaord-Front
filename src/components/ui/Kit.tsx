// The building blocks of every page. Styles: ui.module.css.
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import s from './ui.module.css';
import Icon, { type IconName } from './Icon';
import { MASCOTS, type MascotName } from './mascots';
import type { Tone } from '@/lib/labels';
import { initials } from '@/lib/format';
import type { UserProfile } from '@/types';

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

/** A status: a dot and its label, in the colours of its tone. */
export function Badge({ tone, children, title }: { tone: Tone; children: ReactNode; title?: string }) {
  return (
    <span className={cx(s.badge, s[`tone-${tone}`])} title={title}>
      <span className={s.badgeDot} aria-hidden="true" />
      {children}
    </span>
  );
}

// avatar colours: the three gradients of the landing's people (violet, blue, coral)
const AVATAR_TONES = ['avatarViolet', 'avatarBlue', 'avatarCoral'] as const;
const hash = (str: string) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);

export function Avatar({ user, size = 36 }: { user: Pick<UserProfile, 'id' | 'firstName' | 'lastName' | 'email'>; size?: number }) {
  const tone = AVATAR_TONES[Math.abs(hash(user.id)) % AVATAR_TONES.length];
  return (
    <span className={cx(s.avatar, s[tone])} style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">
      {initials(user)}
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  icon?: IconName;
  busy?: boolean;
  size?: 'md' | 'sm';
};

export function Button({ variant = 'secondary', icon, busy, size = 'md', className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx(s.button, s[`button-${variant}`], size === 'sm' && s.buttonSm, className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {busy ? <span className={s.spinner} aria-hidden="true" /> : icon && <Icon name={icon} size={size === 'sm' ? 16 : 18} />}
      {children}
    </button>
  );
}

/** A white card, with an optional title row (title, small text, action on the right). */
export function Card({
  title,
  hint,
  action,
  children,
  className,
  flush,
}: {
  title?: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** no inner padding: for tables and lists that go edge to edge */
  flush?: boolean;
}) {
  return (
    <section className={cx(s.card, className)}>
      {(title || action) && (
        <header className={s.cardHead}>
          <div>
            {title && <h2 className={s.cardTitle}>{title}</h2>}
            {hint && <p className={s.cardHint}>{hint}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={flush ? s.cardFlush : s.cardBody}>{children}</div>
    </section>
  );
}

export type Figure = {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  /** against the previous period: the sign gives the arrow, `good` says which way is good news */
  trend?: { delta: number; text: string };
  good?: 'up' | 'down';
  alert?: boolean;
};

/** Headline figures in a single card: same height, same rhythm, no empty corner. */
export function Figures({ items, columns = 4 }: { items: Figure[]; columns?: number }) {
  return (
    <div className={s.figures} style={{ '--cols': columns } as CSSProperties}>
      {items.map(({ label, value, detail, trend, good = 'up', alert }) => (
        <div key={label} className={s.figure}>
          <p className={s.figureLabel}>{label}</p>
          <p className={cx(s.figureValue, alert && s.figureCoral)}>
            {value}
            {trend && (
              <span className={cx(s.trend, trend.delta === 0 ? s.trendFlat : trend.delta > 0 === (good === 'up') ? s.trendGood : s.trendBad)}>
                {trend.delta !== 0 && <Icon name={trend.delta > 0 ? 'arrowUp' : 'arrowDown'} size={13} />}
                {trend.text}
              </span>
            )}
          </p>
          {detail && <p className={s.figureDetail}>{detail}</p>}
        </div>
      ))}
    </div>
  );
}

export function PageHeader({
  title,
  lead,
  actions,
  back,
  children,
}: {
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  back?: { to: string; label: string };
  children?: ReactNode;
}) {
  return (
    <header className={s.pageHead}>
      <div className={s.pageHeadText}>
        {back && (
          <Link to={back.to} className={s.back}>
            <Icon name="arrowLeft" size={16} />
            {back.label}
          </Link>
        )}
        <h1 className={s.pageTitle}>{title}</h1>
        {lead && <p className={s.pageLead}>{lead}</p>}
        {children}
      </div>
      {actions && <div className={s.pageActions}>{actions}</div>}
    </header>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <label className={s.search}>
      <span className="sr-only">{label}</span>
      <Icon name="search" size={18} />
      <input type="search" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** One choice among a few: the filters above a table. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div className={s.segmented} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={cx(s.segment, o.value === value && s.segmentOn)}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count !== undefined && <span className={cx(s.segmentCount, 'num')}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** The views of a page, each with how many lines it holds. */
export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div className={s.tabs} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className={cx(s.tab, o.value === value && s.tabOn)} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
          {o.count !== undefined && <span className={cx(s.tabCount, 'num')}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function IconButton({ icon, label, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) {
  return (
    <button type="button" className={s.iconButton} aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={18} />
    </button>
  );
}

/** A form field: the label always visible above, a hint underneath. */
export function Input({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className={s.input}>
      {label}
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" className={s.switch} aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} />;
}

export const FormError = ({ children }: { children: ReactNode }) => (
  <p className={s.formError} role="alert">
    {children}
  </p>
);

export function Select<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <label className={s.select}>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
  unit,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
  unit: string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav className={s.pagination} aria-label="Pagination">
      <span className="num">
        {from}–{to} sur {total} {unit}
      </span>
      <div className={s.pageButtons}>
        <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Page précédente">
          <Icon name="chevronLeft" size={18} />
        </button>
        <span className="num" aria-current="page">
          {page} / {pages}
        </span>
        <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Page suivante">
          <Icon name="chevronRight" size={18} />
        </button>
      </div>
    </nav>
  );
}

export function EmptyState({
  mascot = 'guide',
  title,
  text,
  action,
}: {
  mascot?: MascotName;
  title: string;
  text?: ReactNode;
  action?: ReactNode;
}) {
  const m = MASCOTS[mascot];
  return (
    <div className={s.empty}>
      <img src={m.src} width={m.width} height={m.height} alt="" />
      <p className={s.emptyTitle}>{title}</p>
      {text && <p className={s.emptyText}>{text}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ onRetry, detail }: { onRetry: () => void; detail?: string }) {
  return (
    <EmptyState
      mascot="preoccupee"
      title="Les données ne se sont pas chargées"
      text={detail ? `${detail} Vérifie la connexion, puis réessaie.` : 'Vérifie ta connexion, puis réessaie.'}
      action={
        <Button icon="refresh" onClick={onRetry}>
          Réessayer
        </Button>
      }
    />
  );
}

/** Grey placeholder lines while a list loads. */
export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className={s.skeleton} aria-busy="true" aria-label="Chargement">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} style={{ width: `${88 - ((i * 13) % 30)}%` }} />
      ))}
    </div>
  );
}

/** How much is paid back. The text next to it gives the amounts. */
export function Progress({ value, max, tone = 'violet' }: { value: number; max: number; tone?: 'violet' | 'green' | 'coral' }) {
  const ratio = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <span className={cx(s.progress, s[`progress-${tone}`])} aria-hidden="true">
      <span style={{ width: `${ratio * 100}%` }} />
    </span>
  );
}

/** A label and its value, in the detail panels. */
export function Field({
  label,
  children,
  icon,
  wide,
}: {
  label: string;
  children: ReactNode;
  icon?: IconName;
  /** takes the whole row (long values such as an e-mail) */
  wide?: boolean;
}) {
  return (
    <div className={cx(s.field, wide && s.fieldWide)}>
      <dt>
        {icon && <Icon name={icon} size={15} />}
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

export { cx };
