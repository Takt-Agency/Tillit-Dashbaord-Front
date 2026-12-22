import { db } from '@/data/db';
import { fullName } from '@/lib/format';
import { IN_PROGRESS } from '@/lib/labels';
import type { AccountStatus, UserProfile, UserRole } from '@/types';
import { matches, nowIso, paginate, record, repaymentsOf, sortRows, userOf, wait, type ListQuery } from './core';
import { toRow, type LoanRow } from './loans';

export type UserRow = UserProfile & { loanCount: number; inProgress: number };
export type UserQuery = ListQuery & { role?: UserRole | 'all'; status?: AccountStatus | 'deletion' | 'all' };

const loansOf = (userId: string) => db.loans.filter((l) => l.borrowerId === userId || l.lenderId === userId);

function findUsers({ q, role = 'all', status = 'all', ...query }: UserQuery) {
  const rows: UserRow[] = db.users
    .filter((u) => (role === 'all' || u.role === role) && (status === 'all' || (status === 'deletion' ? u.deletionRequestedAt : u.status === status)))
    .filter((u) => matches(`${fullName(u)} ${u.email} ${u.city ?? ''} ${u.phoneNumber ?? ''}`, q))
    .map((u) => {
      const own = loansOf(u.id);
      return { ...u, loanCount: own.length, inProgress: own.filter((l) => IN_PROGRESS.includes(l.status)).length };
    });
  return sortRows(
    rows,
    query,
    {
      name: (u) => `${u.lastName ?? ''} ${u.firstName ?? ''}`.trim(),
      loans: (u) => u.loanCount,
      lastActiveAt: (u) => u.lastActiveAt,
      createdAt: (u) => u.createdAt,
      status: (u) => u.status,
    },
    'createdAt',
  );
}

// GET /users
export async function listUsers(query: UserQuery = {}) {
  return wait({
    ...paginate(findUsers(query), query),
    counts: {
      all: db.users.length,
      active: db.users.filter((u) => u.status === 'active').length,
      suspended: db.users.filter((u) => u.status === 'suspended').length,
      deletion: db.users.filter((u) => u.deletionRequestedAt).length,
    },
  });
}

export const exportUsers = async (query: UserQuery) => {
  const rows = findUsers(query);
  record('users', 'A exporté des utilisateurs', `${rows.length} comptes`, '/utilisateurs');
  return wait(rows);
};

// GET /users/:id
export async function getUser(id: string) {
  const user = userOf(id);
  if (!user) return wait(null);
  const own = loansOf(id)
    .map(toRow)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const sum = (list: LoanRow[]) => list.reduce((s, l) => s + l.amount.amount, 0);
  const open = own.filter((l) => !['completed', 'declined', 'cancelled'].includes(l.status));
  return wait({
    user,
    loans: own,
    tickets: db.tickets.filter((t) => t.userId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    /** the people to warn if this account goes away */
    affected: [...new Set(open.map((l) => (l.lenderId === id ? l.borrowerName : l.lenderName)))],
    stats: {
      lent: sum(own.filter((l) => l.lenderId === id && l.startDate)),
      borrowed: sum(own.filter((l) => l.borrowerId === id && l.startDate)),
      inProgress: own.filter((l) => IN_PROGRESS.includes(l.status)).length,
      late: own.filter((l) => l.status === 'late' && l.borrowerId === id).length,
    },
  });
}

// PATCH /users/:id
export async function setUserStatus(id: string, status: AccountStatus) {
  const user = userOf(id);
  if (!user) throw new Error('Ce compte n’existe plus.');
  user.status = status;
  user.updatedAt = nowIso();
  record('users', status === 'suspended' ? 'A suspendu un compte' : 'A réactivé un compte', fullName(user), `/utilisateurs/${id}`);
  return wait(user, 260);
}

/**
 * Deletes the account and every personal detail: the loans stay for the other person, without the name.
 * The log keeps a reference only. DELETE /users/:id
 */
export async function deleteUser(id: string) {
  const user = userOf(id);
  if (!user) throw new Error('Ce compte n’existe plus.');
  const code = `compte ${id.slice(0, 8)}`;
  const own = new Set(db.tickets.filter((t) => t.userId === id).map((t) => t.id));
  db.users = db.users.filter((u) => u.id !== id);
  db.tickets = db.tickets.filter((t) => !own.has(t.id));
  db.sent = db.sent.filter((m) => m.userId !== id);
  for (const a of db.audit) {
    if (a.to === `/utilisateurs/${id}`) Object.assign(a, { target: code, to: null });
    if (a.to && own.has(a.to.replace('/support/', ''))) a.to = null;
  }
  record('users', 'A supprimé un compte', code);
  return wait(true, 420);
}

/** Everything tillit holds about a person, for a GDPR access request. GET /users/:id/export */
export async function exportUserData(id: string) {
  const user = userOf(id);
  if (!user) throw new Error('Ce compte n’existe plus.');
  record('users', 'A exporté les données d’un compte', fullName(user), `/utilisateurs/${id}`);
  return wait({
    exportedAt: nowIso(),
    profile: user,
    // the other person's details are theirs: only the side taken is given
    loans: loansOf(id).map(({ borrowerId, lenderId, initiatorId, ...loan }) => ({
      ...loan,
      side: lenderId === id ? 'lender' : borrowerId === id ? 'borrower' : null,
      proposedByMe: initiatorId === id,
      repayments: repaymentsOf(loan.id).map(({ loanId: _loan, ...r }) => r),
    })),
    // internal notes are included on purpose: they are about the person
    supportRequests: db.tickets.filter((t) => t.userId === id),
    messagesReceived: db.sent.filter((m) => m.userId === id),
  });
}
