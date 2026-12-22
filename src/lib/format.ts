import type { UserProfile } from '@/types';

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const euroCents = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const number = new Intl.NumberFormat('fr-FR');
const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 });

/** 1 250 € (cents only when there are some) */
export const formatMoney = (value: number) => (Number.isInteger(value) ? euro : euroCents).format(value);
export const formatNumber = (value: number) => number.format(value);
export const formatPercent = (ratio: number) => percent.format(ratio);

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const dateShort = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const dateTime = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'short' });
const monthLong = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

export const formatDate = (iso: string | null | undefined) => (iso ? dateFmt.format(new Date(iso)) : '—');
export const formatDay = (iso: string) => dateShort.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatMonth = (d: Date) => monthFmt.format(d).replace('.', '');
export const formatMonthLong = (d: Date) => monthLong.format(d);

const rtf = new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' });
/** "il y a 3 h", "hier", "dans 5 jours" */
export function formatRelative(iso: string | null | undefined) {
  if (!iso) return '—';
  const diff = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(diff);
  if (abs < 60_000) return 'à l’instant';
  if (abs < 3_600_000) return rtf.format(Math.round(diff / 60_000), 'minute');
  if (abs < 86_400_000) return rtf.format(Math.round(diff / 3_600_000), 'hour');
  if (abs < 30 * 86_400_000) return rtf.format(Math.round(diff / 86_400_000), 'day');
  if (abs < 365 * 86_400_000) return rtf.format(Math.round(diff / (30 * 86_400_000)), 'month');
  return rtf.format(Math.round(diff / (365 * 86_400_000)), 'year');
}

export const fullName = (u: Pick<UserProfile, 'firstName' | 'lastName' | 'email'> | null | undefined) =>
  u ? [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email : 'Utilisateur supprimé';

export const initials = (u: Pick<UserProfile, 'firstName' | 'lastName' | 'email'>) =>
  ((u.firstName?.[0] ?? u.email[0]) + (u.lastName?.[0] ?? '')).toUpperCase();
