// The sign-ups of tillitapp.fr. When .env.local gives the address of the site's API, the list is the
// real one (read, CSV export, deletion) and stays in memory only. Otherwise it is the demo list.
import { db } from '@/data/db';
import type { WaitlistEntry } from '@/types';
import { DAY, matches, nowIso, paginate, record, sortRows, time, wait, type ListQuery } from './core';

/** Set by vite.config.ts: true when the address and the password of the real API are configured. */
// typeof: a development server started before this flag existed does not define it
export const WAITLIST_LIVE = typeof __WAITLIST_LIVE__ !== 'undefined' && __WAITLIST_LIVE__;

type Signup = { id: number; prenom: string; email: string; consent_at: string; source: string | null };

async function live(path: string, init?: RequestInit) {
  const res = await fetch(`/waitlist-api${path}`, init);
  if (res.status === 401) throw new Error('Le site refuse l’identifiant ou le mot de passe.');
  if (!res.ok) throw new Error(`Le site a répondu ${res.status}.`);
  return res.json();
}

async function all(): Promise<WaitlistEntry[]> {
  if (!WAITLIST_LIVE) return db.waitlist;
  const { inscrits } = (await live('/inscrits')) as { inscrits: Signup[] };
  return inscrits.map((x) => ({
    id: String(x.id),
    email: x.email,
    firstName: x.prenom || null,
    source: x.source || 'Site',
    createdAt: new Date(x.consent_at).toISOString(),
    invitedAt: null,
  }));
}

export type WaitlistQuery = ListQuery & { invited?: 'all' | 'yes' | 'no' };

function find(entries: WaitlistEntry[], { q, invited = 'all', ...query }: WaitlistQuery) {
  const rows = entries
    .filter((e) => invited === 'all' || (invited === 'yes' ? e.invitedAt : !e.invitedAt))
    .filter((e) => matches(`${e.email} ${e.firstName ?? ''}`, q));
  return sortRows(rows, query, { name: (e) => e.firstName ?? e.email, source: (e) => e.source, createdAt: (e) => e.createdAt, invitedAt: (e) => e.invitedAt }, 'createdAt');
}

export async function listWaitlist(query: WaitlistQuery = {}) {
  const entries = await all();
  // sign-ups of the last 12 weeks, oldest first
  const now = Date.now();
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const end = now - (11 - i) * 7 * DAY;
    return {
      start: new Date(end - 7 * DAY).toISOString(),
      count: entries.filter((e) => time(e.createdAt) > end - 7 * DAY && time(e.createdAt) <= end).length,
    };
  });
  return wait(
    {
      ...paginate(find(entries, query), query),
      stats: { total: entries.length, invited: entries.filter((e) => e.invitedAt).length, thisWeek: weeks[11].count, lastWeek: weeks[10].count, weeks },
    },
    WAITLIST_LIVE ? 0 : undefined,
  );
}

export async function exportWaitlist(query: WaitlistQuery) {
  const rows = find(await all(), query);
  record('waitlist', 'A exporté la liste d’attente', `${rows.length} inscrits`, '/liste-attente');
  return rows;
}

/** Demo only: the site has no route to send invitations yet. */
export async function inviteWaitlist(ids: string[]) {
  const at = nowIso();
  let n = 0;
  for (const e of db.waitlist)
    if (ids.includes(e.id) && !e.invitedAt) {
      e.invitedAt = at;
      n += 1;
    }
  record('waitlist', 'A invité des inscrits', `${n} personne${n > 1 ? 's' : ''}`, '/liste-attente');
  return wait(n, 320);
}

/** Removes a sign-up for good. The address is not written in the log. */
export async function deleteSignup(id: string) {
  if (WAITLIST_LIVE) await live(`/inscrits/${encodeURIComponent(id)}`, { method: 'DELETE' });
  else db.waitlist = db.waitlist.filter((e) => e.id !== id);
  record('waitlist', 'A supprimé un inscrit', 'Liste d’attente', '/liste-attente');
  return true;
}
