// The figures: overview, statistics, menu counters, alerts, global search.
import { db } from '@/data/db';
import { formatMoney, fullName } from '@/lib/format';
import { TICKET_CATEGORY } from '@/lib/labels';
import { LOAN_STATUSES, type Loan } from '@/types';
import { countBy, DAY, loanOf, matches, nameOf, repaymentsOf, time, userOf, wait } from './core';

// --- Menu and alerts ---------------------------------------------------- GET /todo
export async function getNavCounts() {
  return wait(
    {
      late: db.loans.filter((l) => l.status === 'late').length,
      changes: db.changes.filter((c) => c.status === 'pending').length,
      tickets: db.tickets.filter((t) => t.status === 'open').length,
    },
    60,
  );
}

export type Alert = { id: string; at: string; tone: 'coral' | 'amber' | 'violet'; title: string; text: string; to: string };

export async function getAlerts() {
  const alerts: Alert[] = [
    ...db.tickets
      .filter((t) => t.status === 'open')
      .map((t) => ({ id: t.id, at: t.createdAt, tone: t.category === 'disagreement' ? ('coral' as const) : ('violet' as const), title: TICKET_CATEGORY[t.category].label, text: `${nameOf(t.userId)} · ${t.subject}`, to: `/support/${t.id}` })),
    ...db.users
      .filter((u) => u.deletionRequestedAt)
      .map((u) => ({ id: `del-${u.id}`, at: u.deletionRequestedAt!, tone: 'amber' as const, title: 'Suppression de compte demandée', text: fullName(u), to: `/utilisateurs/${u.id}` })),
    ...db.repayments
      .filter((r) => r.status === 'refused')
      .map((r) => ({ id: r.id, at: r.declaredAt!, tone: 'coral' as const, title: 'Remboursement non reçu', text: `${loanOf(r.loanId)!.reference} · ${formatMoney(r.amount.amount)}`, to: `/prets/${r.loanId}` })),
  ];
  return wait(alerts.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12), 80);
}

// --- Global search --------------------------------------------------------- GET /search?q=
export type Hit = { id: string; kind: 'user' | 'loan' | 'ticket'; title: string; text: string; to: string };

export async function search(q: string) {
  if (q.trim().length < 2) return [] as Hit[];
  const users: Hit[] = db.users.filter((u) => matches(`${fullName(u)} ${u.email} ${u.phoneNumber ?? ''}`, q)).slice(0, 5).map((u) => ({ id: u.id, kind: 'user', title: fullName(u), text: u.email, to: `/utilisateurs/${u.id}` }));
  const loans: Hit[] = db.loans
    .filter((l) => matches(`${l.reference} ${l.purpose} ${nameOf(l.borrowerId)} ${nameOf(l.lenderId)}`, q))
    .slice(0, 5)
    .map((l) => ({ id: l.id, kind: 'loan', title: `${l.reference} · ${formatMoney(l.amount.amount)}`, text: `${nameOf(l.lenderId)} → ${nameOf(l.borrowerId)}`, to: `/prets/${l.id}` }));
  const tickets: Hit[] = db.tickets.filter((t) => matches(`${t.reference} ${t.subject} ${nameOf(t.userId)}`, q)).slice(0, 4).map((t) => ({ id: t.id, kind: 'ticket', title: t.subject, text: `${t.reference} · ${nameOf(t.userId)}`, to: `/support/${t.id}` }));
  return wait([...users, ...loans, ...tickets], 80);
}

// --- The 8 indicators of the MVP --------------------------------- GET /insights?days=30
export type Metric = { value: number; before: number; detail?: string };
const between = (iso: string | null, from: number, to: number) => time(iso) >= from && time(iso) < to && iso !== null;

function metricsOf(from: number, to: number) {
  const proposed = db.loans.filter((l) => between(l.createdAt, from, to));
  const accepted = proposed.filter((l) => l.acceptedAt).length;
  const answered = accepted + proposed.filter((l) => l.status === 'declined').length;
  const invited = db.invitations.filter((i) => between(i.sentAt, from, to));
  const declared = db.repayments.filter((r) => between(r.declaredAt, from, to));
  // the second loan someone proposes: they came back
  const byInitiator = new Map<string, Loan[]>();
  for (const l of db.loans) byInitiator.set(l.initiatorId, [...(byInitiator.get(l.initiatorId) ?? []), l]);
  const second = [...byInitiator.values()].filter((list) => {
    const dates = list.map((l) => l.createdAt).sort();
    return dates.length > 1 && between(dates[1], from, to);
  }).length;
  return {
    accounts: db.users.filter((u) => between(u.createdAt, from, to)).length,
    proposed: proposed.length,
    acceptance: answered ? accepted / answered : 0,
    answered,
    accepted,
    conversion: invited.length ? invited.filter((i) => i.joinedAt).length / invited.length : 0,
    joined: invited.filter((i) => i.joinedAt).length,
    invited: invited.length,
    activated: db.loans.filter((l) => between(l.startDate, from, to)).length,
    declared: declared.length,
    validated: declared.filter((r) => r.status === 'paid').length,
    changes: db.changes.filter((c) => c.kind === 'reschedule' && between(c.createdAt, from, to)).length,
    second,
  };
}

export async function getMetrics(days: number) {
  const now = Date.now();
  return wait({ now: metricsOf(now - days * DAY, now + 1), before: metricsOf(now - 2 * days * DAY, now - days * DAY) });
}

/** The first day of the month, `back` months ago. */
const monthStart = (back: number) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() - back, 1);
};
const monthly = <T,>(rows: T[], at: (r: T) => string | null, amount: (r: T) => number) =>
  Array.from({ length: 12 }, (_, i) => {
    const from = monthStart(11 - i);
    const own = rows.filter((r) => between(at(r), from.getTime(), monthStart(10 - i).getTime()));
    return { month: from.toISOString(), count: own.length, amount: own.reduce((s, r) => s + amount(r), 0) };
  });

// --- Overview -------------------------------------------------------------- GET /overview
export type Activity = { id: string; at: string; kind: 'user' | 'loan' | 'repayment' | 'ticket'; title: string; text: string; to: string };

export async function getOverview() {
  const now = Date.now();
  const missing = db.repayments
    .filter((r) => r.status === 'late' || r.status === 'refused')
    .map((r) => {
      const l = loanOf(r.loanId)!;
      return { ...r, reference: l.reference, borrower: userOf(l.borrowerId), borrowerName: nameOf(l.borrowerId), lenderName: nameOf(l.lenderId), days: Math.max(1, Math.floor((now - time(r.dueDate)) / DAY)) };
    })
    .sort((a, b) => b.days - a.days);
  const open = db.tickets.filter((t) => t.status === 'open');
  const changes = db.changes.filter((c) => c.status === 'pending');
  const deletions = db.users.filter((u) => u.deletionRequestedAt);
  const oldest = (dates: (string | null)[]) => (dates.length ? Math.floor((now - Math.min(...dates.map(time))) / DAY) : 0);

  const activity: Activity[] = [
    ...db.users.map((u) => ({ id: `u${u.id}`, at: u.createdAt, kind: 'user' as const, title: 'Nouveau compte', text: fullName(u), to: `/utilisateurs/${u.id}` })),
    ...db.loans.map((l) => ({ id: `l${l.id}`, at: l.createdAt, kind: 'loan' as const, title: `Prêt proposé · ${formatMoney(l.amount.amount)}`, text: `${nameOf(l.lenderId)} et ${nameOf(l.borrowerId)}`, to: `/prets/${l.id}` })),
    ...db.repayments.filter((r) => r.paidAt).map((r) => ({ id: `r${r.id}`, at: r.paidAt!, kind: 'repayment' as const, title: `Remboursement confirmé · ${formatMoney(r.amount.amount)}`, text: loanOf(r.loanId)!.reference, to: `/prets/${r.loanId}` })),
    ...db.tickets.map((t) => ({ id: `t${t.id}`, at: t.createdAt, kind: 'ticket' as const, title: 'Demande au support', text: t.subject, to: `/support/${t.id}` })),
  ]
    .filter((a) => time(a.at) <= now)
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);

  return wait({
    todo: {
      late: { count: missing.length, days: missing[0]?.days ?? 0 },
      tickets: { count: open.length, disagreements: open.filter((t) => t.category === 'disagreement').length },
      changes: { count: changes.length, days: oldest(changes.map((c) => c.createdAt)) },
      deletions: { count: deletions.length, days: oldest(deletions.map((u) => u.deletionRequestedAt)) },
    },
    months: monthly(db.loans, (l) => l.createdAt, (l) => l.amount.amount),
    status: countBy(LOAN_STATUSES, db.loans, (l) => l.status),
    missing: missing.slice(0, 6),
    activity,
  });
}

// --- Statistics --------------------------------------------------- GET /statistics?days=90
const BANDS: [number, number][] = [[0, 100], [100, 250], [250, 500], [500, 750], [750, 1000], [1000, 1501]];

export async function getStatistics(days: number) {
  const from = days ? Date.now() - days * DAY : 0;
  const to = Date.now() + 1;
  const loans = db.loans.filter((l) => between(l.createdAt, from, to));
  const invited = db.invitations.filter((i) => between(i.sentAt, from, to));
  const agreed = loans.filter((l) => l.acceptedAt);
  const done = loans.filter((l) => l.status === 'completed');
  const paid = db.repayments.filter((r) => between(r.paidAt, from, to));
  const onTime = paid.filter((r) => time(r.paidAt) <= time(r.dueDate) + 2 * DAY);
  const answers = agreed.map((l) => (time(l.acceptedAt) - time(l.createdAt)) / 3_600_000);
  const purposes = [...new Set(loans.map((l) => l.purpose))]
    .map((label) => ({ label, count: loans.filter((l) => l.purpose === label).length }))
    .sort((a, b) => b.count - a.count);
  const average = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);

  return wait({
    figures: {
      average: Math.round(average(loans.map((l) => l.amount.amount))),
      onTime: paid.length ? onTime.length / paid.length : 0,
      answerHours: average(answers),
      schedule: average(agreed.filter((l) => l.startDate).map((l) => repaymentsOf(l.id).length)),
    },
    invitations: [
      { label: 'Invitations envoyées', count: invited.length },
      { label: 'Liens ouverts', count: invited.filter((i) => i.openedAt).length },
      { label: 'Comptes créés', count: invited.filter((i) => i.joinedAt).length },
    ],
    funnel: [
      { label: 'Prêts proposés', count: loans.length },
      { label: 'Acceptés', count: agreed.length },
      { label: 'Versement confirmé', count: loans.filter((l) => l.startDate).length },
      { label: 'Entièrement remboursés', count: done.length },
    ],
    repaid: monthly(db.repayments.filter((r) => r.paidAt), (r) => r.paidAt, (r) => r.amount.amount),
    bands: BANDS.map(([a, b]) => ({ label: a === 0 ? 'Moins de 100 €' : b > 1500 ? '1 000 à 1 500 €' : `${a} à ${b - 1} €`, count: loans.filter((l) => l.amount.amount >= a && l.amount.amount < b).length })),
    purposes: purposes.slice(0, 6),
  });
}
