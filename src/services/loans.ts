import { db } from '@/data/db';
import { IN_PROGRESS } from '@/lib/labels';
import { formatDate, formatMoney } from '@/lib/format';
import { LOAN_STATUSES, type ChangeRequest, type ChangeStatus, type Loan, type LoanEvent, type LoanStatus, type Repayment, type RepaymentStatus } from '@/types';
import { countBy, DAY, loanOf, matches, nameOf, newId, nowIso, paginate, record, repaymentsOf, sortRows, time, userOf, wait, type ListQuery } from './core';

// --- Loans -------------------------------------------------------------- GET /loans
export type LoanRow = Loan & {
  borrowerName: string;
  lenderName: string;
  paid: number;
  remaining: number;
  nextDue: string | null;
  repaymentCount: number;
  paidCount: number;
};

export function toRow(loan: Loan): LoanRow {
  const own = repaymentsOf(loan.id);
  const done = own.filter((r) => r.status === 'paid');
  const paid = done.reduce((s, r) => s + r.amount.amount, 0);
  const next = own.find((r) => r.status !== 'paid');
  return {
    ...loan,
    borrowerName: nameOf(loan.borrowerId),
    lenderName: nameOf(loan.lenderId),
    paid,
    remaining: IN_PROGRESS.includes(loan.status) ? loan.amount.amount - paid : 0,
    nextDue: IN_PROGRESS.includes(loan.status) ? next?.dueDate ?? null : null,
    repaymentCount: own.length,
    paidCount: done.length,
  };
}

export type LoanQuery = ListQuery & { status?: LoanStatus | 'all' };

function findLoans({ q, status = 'all', ...query }: LoanQuery) {
  const rows = db.loans
    .filter((l) => status === 'all' || l.status === status)
    .map(toRow)
    .filter((l) => matches(`${l.reference} ${l.borrowerName} ${l.lenderName} ${l.purpose}`, q));
  return sortRows(
    rows,
    query,
    {
      reference: (l) => l.reference,
      people: (l) => l.lenderName,
      amount: (l) => l.amount.amount,
      paid: (l) => (l.repaymentCount ? l.paid / l.amount.amount : null),
      nextDue: (l) => l.nextDue,
      status: (l) => LOAN_STATUSES.indexOf(l.status),
      createdAt: (l) => l.createdAt,
    },
    'createdAt',
  );
}

export async function listLoans(query: LoanQuery = {}) {
  const followed = db.loans.filter((l) => IN_PROGRESS.includes(l.status)).map(toRow);
  return wait({
    ...paginate(findLoans(query), query),
    counts: countBy(LOAN_STATUSES, db.loans, (l) => l.status),
    summary: {
      inProgress: followed.length,
      amount: followed.reduce((s, l) => s + l.amount.amount, 0),
      remaining: followed.reduce((s, l) => s + l.remaining, 0),
      late: followed.filter((l) => l.status === 'late').length,
      average: db.loans.length ? Math.round(db.loans.reduce((s, l) => s + l.amount.amount, 0) / db.loans.length) : 0,
    },
  });
}

export const exportLoans = async (query: LoanQuery) => {
  const rows = findLoans(query);
  record('loans', 'A exporté des prêts', `${rows.length} prêts`, '/prets');
  return wait(rows);
};

function eventsOf(loan: Loan, own: Repayment[], changes: ChangeRequest[]): LoanEvent[] {
  const events: LoanEvent[] = [];
  const add = (at: string | null, tone: LoanEvent['tone'], label: string) => at && events.push({ id: `${loan.id}-${events.length}`, at, tone, label });
  const other = loan.initiatorId === loan.lenderId ? loan.borrowerId : loan.lenderId;

  add(loan.createdAt, 'violet', `${nameOf(loan.initiatorId)} a proposé le prêt à ${nameOf(other)}`);
  if (loan.status === 'negotiating') add(loan.updatedAt, 'amber', `${nameOf(other)} a proposé d’autres dates`);
  if (loan.status === 'declined') add(loan.closedAt, 'neutral', `${nameOf(other)} a refusé la proposition`);
  if (loan.status === 'cancelled') add(loan.closedAt, 'neutral', 'La proposition a été annulée');
  add(loan.acceptedAt, 'violet', 'Accord confirmé des deux côtés');
  add(loan.sentAt, 'violet', `${nameOf(loan.lenderId)} a déclaré le versement`);
  add(loan.startDate, 'green', `${nameOf(loan.borrowerId)} a confirmé la réception : le prêt est actif`);
  for (const r of own) {
    if (r.status === 'paid') add(r.paidAt, 'green', `Remboursement ${r.rank} confirmé (${formatMoney(r.amount.amount)})`);
    if (r.status === 'declared') add(r.declaredAt, 'amber', `Remboursement ${r.rank} déclaré, à confirmer par le prêteur`);
    if (r.status === 'refused') add(r.declaredAt, 'coral', `Remboursement ${r.rank} déclaré, mais non reçu par le prêteur`);
    if (r.status === 'late') add(r.dueDate, 'coral', `Échéance ${r.rank} passée sans remboursement`);
  }
  for (const c of changes) {
    const what = c.kind === 'early' ? 'rembourser plus tôt' : `décaler au ${formatDate(c.proposedDate)}`;
    add(c.createdAt, 'amber', `${nameOf(c.requestedBy)} a demandé à ${what}`);
    if (c.status !== 'pending') add(c.decidedAt, c.status === 'accepted' ? 'green' : 'neutral', c.status === 'accepted' ? 'Demande acceptée' : 'Demande refusée');
  }
  if (loan.status === 'completed') add(loan.closedAt, 'green', 'Prêt entièrement remboursé');
  // nothing that has not happened yet
  return events
    .filter((e) => time(e.at) <= Date.now())
    .map((e, i) => ({ e, i }))
    .sort((a, b) => b.e.at.localeCompare(a.e.at) || b.i - a.i)
    .map(({ e }) => e);
}

// GET /loans/:id
export async function getLoan(id: string) {
  const loan = loanOf(id);
  if (!loan) return wait(null);
  const own = repaymentsOf(id);
  const changes = db.changes.filter((c) => c.loanId === id);
  return wait({
    loan: toRow(loan),
    borrower: userOf(loan.borrowerId),
    lender: userOf(loan.lenderId),
    repayments: own,
    changes,
    tickets: db.tickets.filter((t) => t.loanId === id),
    events: eventsOf(loan, own, changes),
  });
}

/** A gentle reminder, sent by tillit to the person who has something to do. POST /loans/:id/reminders */
export async function remind(loanId: string, who: 'borrower' | 'lender', templateId: string) {
  const loan = loanOf(loanId);
  if (!loan) throw new Error('Ce prêt n’existe plus.');
  const user = userOf(who === 'borrower' ? loan.borrowerId : loan.lenderId);
  if (!user) throw new Error('Cette personne a supprimé son compte.');
  const template = db.templates.find((t) => t.id === templateId)!;
  db.sent.push({ id: newId(), templateId, userId: user.id, loanId, channel: template.channel, status: 'delivered', sentAt: nowIso() });
  record('loans', 'A envoyé un rappel', loan.reference, `/prets/${loanId}`);
  return wait(user.firstName ?? user.email, 300);
}

// --- Repayments --------------------------------------------------------- GET /repayments
export const REPAYMENT_TABS = ['late', 'declared', 'refused', 'scheduled', 'paid'] as const satisfies readonly RepaymentStatus[];

export type RepaymentRow = Repayment & { reference: string; borrowerName: string; lenderName: string; count: number };
export type RepaymentQuery = ListQuery & { status?: RepaymentStatus | 'all' };

function findRepayments({ q, status = 'all', ...query }: RepaymentQuery) {
  const loans = new Map(db.loans.map((l) => [l.id, l]));
  const counts = new Map<string, number>();
  for (const r of db.repayments) counts.set(r.loanId, (counts.get(r.loanId) ?? 0) + 1);
  const names = new Map(db.users.map((u) => [u.id, nameOf(u.id)]));
  const name = (id: string) => names.get(id) ?? nameOf(id);
  const rows: RepaymentRow[] = db.repayments
    .filter((r) => status === 'all' || r.status === status)
    .map((r) => {
      const l = loans.get(r.loanId)!;
      return { ...r, reference: l.reference, borrowerName: name(l.borrowerId), lenderName: name(l.lenderId), count: counts.get(r.loanId)! };
    })
    .filter((r) => matches(`${r.reference} ${r.borrowerName} ${r.lenderName}`, q));
  return sortRows(
    rows,
    query,
    {
      dueDate: (r) => r.dueDate,
      borrower: (r) => r.borrowerName,
      reference: (r) => r.reference,
      amount: (r) => r.amount.amount,
      declaredAt: (r) => r.declaredAt,
      paidAt: (r) => r.paidAt,
    },
    'dueDate',
    status === 'paid' || status === 'all' ? 'desc' : 'asc',
  );
}

export async function listRepayments(query: RepaymentQuery = {}) {
  const since = Date.now() - 30 * DAY;
  const recent = db.repayments.filter((r) => r.status === 'paid' && time(r.paidAt) >= since);
  const sum = (list: Repayment[]) => list.reduce((s, r) => s + r.amount.amount, 0);
  const of = (s: RepaymentStatus) => db.repayments.filter((r) => r.status === s);
  const soon = of('scheduled').filter((r) => time(r.dueDate) < Date.now() + 7 * DAY);
  return wait({
    ...paginate(findRepayments(query), query),
    counts: countBy(REPAYMENT_TABS, db.repayments, (r) => r.status),
    summary: {
      paid: { count: recent.length, amount: sum(recent) },
      declared: { count: of('declared').length, amount: sum(of('declared')) },
      late: { count: of('late').length + of('refused').length, amount: sum(of('late')) + sum(of('refused')) },
      soon: { count: soon.length, amount: sum(soon) },
    },
  });
}

export const exportRepayments = async (query: RepaymentQuery) => {
  const rows = findRepayments(query);
  record('loans', 'A exporté des remboursements', `${rows.length} remboursements`, '/remboursements');
  return wait(rows);
};

/** Loans accepted by both, whose money is not confirmed yet. GET /loans?status=accepted */
export async function listTransfers() {
  const rows = db.loans.filter((l) => l.status === 'accepted').map(toRow);
  return wait(rows.sort((a, b) => time(a.acceptedAt) - time(b.acceptedAt)));
}

// --- Changes asked on a loan --------------------------------------------- GET /change-requests
export type ChangeRow = ChangeRequest & { reference: string; borrowerName: string; lenderName: string; remaining: number };
export type ChangeQuery = ListQuery & { status?: ChangeStatus | 'all'; kind?: ChangeRequest['kind'] | 'all' };

export async function listChanges({ q, status = 'pending', kind = 'all', ...query }: ChangeQuery = {}) {
  const rows: ChangeRow[] = db.changes
    .filter((c) => (status === 'all' || c.status === status) && (kind === 'all' || c.kind === kind))
    .map((c) => {
      const l = toRow(loanOf(c.loanId)!);
      return { ...c, reference: l.reference, borrowerName: l.borrowerName, lenderName: l.lenderName, remaining: l.remaining };
    })
    .filter((c) => matches(`${c.reference} ${c.borrowerName} ${c.lenderName} ${c.reason}`, q));
  const sorted = sortRows(rows, query, { createdAt: (c) => c.createdAt, reference: (c) => c.reference, proposedDate: (c) => c.proposedDate }, 'createdAt', status === 'pending' ? 'asc' : 'desc');
  const decided = db.changes.filter((c) => c.status !== 'pending');
  const accepted = decided.filter((c) => c.status === 'accepted');
  const delays = decided.map((c) => time(c.decidedAt) - time(c.createdAt));
  return wait({
    ...paginate(sorted, query),
    counts: countBy(['pending', 'accepted', 'declined'] as const, db.changes, (c) => c.status),
    summary: {
      acceptedRate: decided.length ? accepted.length / decided.length : 0,
      averageHours: delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length / 3_600_000 : 0,
      early: db.changes.filter((c) => c.kind === 'early').length,
    },
  });
}
