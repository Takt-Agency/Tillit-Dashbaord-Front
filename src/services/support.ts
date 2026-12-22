import { db } from '@/data/db';
import type { Ticket, TicketCategory, TicketStatus } from '@/types';
import { countBy, currentActor, loanOf, matches, nameOf, newId, nowIso, record, userOf, wait } from './core';

export type TicketRow = Ticket & { userName: string; loanReference: string | null; assigneeName: string | null };

const row = (t: Ticket): TicketRow => ({
  ...t,
  userName: nameOf(t.userId),
  loanReference: loanOf(t.loanId)?.reference ?? null,
  assigneeName: db.team.find((m) => m.id === t.assigneeId)?.name ?? null,
});

const find = (id: string) => {
  const t = db.tickets.find((x) => x.id === id);
  if (!t) throw new Error('Cette demande n’existe plus.');
  return t;
};

export type TicketQuery = { q?: string; status?: TicketStatus | 'all'; category?: TicketCategory | 'all' };

// GET /tickets
export async function listTickets({ q, status = 'open', category = 'all' }: TicketQuery = {}) {
  const items = db.tickets
    .filter((t) => (status === 'all' || t.status === status) && (category === 'all' || t.category === category))
    .map(row)
    .filter((t) => matches(`${t.reference} ${t.subject} ${t.userName} ${t.loanReference ?? ''}`, q))
    // what waits for us: the disagreements, then the oldest. The rest: the latest first.
    .sort((a, b) =>
      status === 'open'
        ? Number(b.category === 'disagreement') - Number(a.category === 'disagreement') || a.updatedAt.localeCompare(b.updatedAt)
        : b.updatedAt.localeCompare(a.updatedAt),
    );
  return wait({ items, counts: countBy(['open', 'waiting', 'closed'] as const, db.tickets, (t) => t.status) });
}

// GET /tickets/:id
export async function getTicket(id: string) {
  const t = db.tickets.find((x) => x.id === id);
  return wait(t ? { ticket: row(t), user: userOf(t.userId), loan: loanOf(t.loanId), team: db.team.filter((m) => m.role !== 'viewer') } : null);
}

/** An answer sent to the person, or a note only the team sees. POST /tickets/:id/messages */
export async function addMessage(id: string, text: string, kind: 'team' | 'note') {
  const t = find(id);
  t.messages.push({ id: newId(), from: kind, author: currentActor(), text, at: nowIso() });
  t.updatedAt = nowIso();
  if (kind === 'team') t.status = 'waiting';
  record('support', kind === 'team' ? 'A répondu à la demande' : 'A ajouté une note', t.reference, `/support/${id}`);
  return wait(row(t), 260);
}

// PATCH /tickets/:id
export async function updateTicket(id: string, change: { status?: TicketStatus; assigneeId?: string | null }) {
  const t = find(id);
  Object.assign(t, change, { updatedAt: nowIso() });
  const action =
    change.status === 'closed' ? 'A fermé la demande' : change.status ? 'A rouvert la demande' : change.assigneeId ? `A confié la demande à ${row(t).assigneeName}` : 'A retiré le responsable';
  record('support', action, t.reference, `/support/${id}`);
  return wait(row(t), 220);
}
