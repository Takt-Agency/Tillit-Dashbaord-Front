// What every service shares: the future HTTP call, the demo delay, lists, and the log of actions.
import { db, save } from '@/data/db';
import { fullName } from '@/lib/format';
import type { AuditArea, Paginated, SortDir } from '@/types';

export const DAY = 86_400_000;

/** For Dashboard-Back: same-origin /api (proxied by Vite in development). */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return (await res.json()) as T;
}

/** Answers with a copy, after a short delay so the loading states are visible. */
export const wait = <T,>(value: T, ms = 180): Promise<T> =>
  new Promise((resolve) => window.setTimeout(() => resolve(structuredClone(value)), ms));

export const time = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : 0);
export const nowIso = () => new Date().toISOString();
export const newId = () => crypto.randomUUID();

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
/** every word of the search must be somewhere in the text, accents ignored */
export const matches = (haystack: string, q?: string) => {
  const words = normalize(q ?? '').split(/\s+/).filter(Boolean);
  const text = normalize(haystack);
  return words.every((w) => text.includes(w));
};

export interface ListQuery {
  q?: string;
  page?: number;
  pageSize?: number;
  sort?: string;
  dir?: SortDir;
}

type Value = string | number | null;
/** Sorts on one of the given values. Empty values always come last. */
export function sortRows<T>(rows: T[], { sort, dir = 'asc' }: ListQuery, by: Record<string, (row: T) => Value>, fallback: string, fallbackDir: SortDir = 'desc') {
  const known = sort && by[sort];
  const get = known || by[fallback];
  const sign = (known ? dir : fallbackDir) === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    if (x === y) return 0;
    if (x === null || x === '') return 1;
    if (y === null || y === '') return -1;
    return sign * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'fr'));
  });
}

export function paginate<T>(items: T[], { page = 1, pageSize = 15 }: ListQuery): Paginated<T> {
  // a filter or a deletion can leave the address on a page that no longer exists
  const last = Math.max(1, Math.ceil(items.length / pageSize));
  const p = Math.min(last, Math.max(1, Math.floor(page) || 1));
  return { items: items.slice((p - 1) * pageSize, p * pageSize), total: items.length, page: p, pageSize };
}

export const countBy = <K extends string, T>(keys: readonly K[], rows: T[], of: (row: T) => K) =>
  Object.fromEntries(keys.map((k) => [k, rows.filter((r) => of(r) === k).length])) as Record<K, number>;

// --- Lookups ---
export const userOf = (id: string | null) => db.users.find((u) => u.id === id) ?? null;
export const nameOf = (id: string | null) => fullName(userOf(id));
export const loanOf = (id: string | null) => db.loans.find((l) => l.id === id) ?? null;
export const repaymentsOf = (loanId: string) => db.repayments.filter((r) => r.loanId === loanId);

// --- Log ---
let actor = 'Équipe';
/** Set by the sign-in: whose name goes in the log. */
export const setActor = (name: string) => {
  actor = name;
};
export const currentActor = () => actor;

const listeners = new Set<() => void>();
/** Calls back after every change made by the team; returns the way to stop. */
export const onChange = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Writes the action in the log, then keeps the new state. Every change goes through here. */
export function record(area: AuditArea, action: string, target: string, to: string | null = null) {
  db.audit.push({ id: newId(), at: nowIso(), actor, area, action, target, to });
  save();
  listeners.forEach((l) => l());
}
