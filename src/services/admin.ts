// Messages, team, log, settings.
import { db, resetDemo as reset } from '@/data/db';
import type { AuditArea, Channel, FaqEntry, LegalText, MessageTemplate, SentMessage, Settings, TeamRole } from '@/types';
import { currentActor, DAY, loanOf, matches, nameOf, newId, nowIso, paginate, record, sortRows, time, wait, type ListQuery } from './core';

// --- Messages ------------------------------------------------------------ GET /messages
export type SentRow = SentMessage & { userName: string; loanReference: string | null; templateName: string };
export type SentQuery = ListQuery & { status?: SentMessage['status'] | 'all'; channel?: Channel | 'all' };

export async function listTemplates() {
  const since = Date.now() - 30 * DAY;
  const recent = db.sent.filter((m) => time(m.sentAt) >= since);
  return wait({
    items: db.templates.map((t) => {
      const own = recent.filter((m) => m.templateId === t.id);
      return { ...t, sent: own.length, opened: own.filter((m) => m.status === 'opened').length };
    }),
    summary: {
      sent: recent.length,
      opened: recent.filter((m) => m.status === 'opened').length,
      failed: recent.filter((m) => m.status === 'failed').length,
    },
  });
}

export async function saveTemplate(id: string, change: Partial<Pick<MessageTemplate, 'title' | 'body' | 'enabled'>>) {
  const t = db.templates.find((x) => x.id === id);
  if (!t) throw new Error('Ce message n’existe plus.');
  Object.assign(t, change);
  record('messages', change.enabled === undefined ? 'A modifié un message' : change.enabled ? 'A activé un message' : 'A mis en pause un message', t.name, '/relances');
  return wait(t, 220);
}

export async function listSent({ q, status = 'all', channel = 'all', ...query }: SentQuery = {}) {
  const templates = new Map(db.templates.map((t) => [t.id, t.name]));
  const rows: SentRow[] = db.sent
    .filter((m) => (status === 'all' || m.status === status) && (channel === 'all' || m.channel === channel))
    .map((m) => ({ ...m, userName: nameOf(m.userId), loanReference: loanOf(m.loanId)?.reference ?? null, templateName: templates.get(m.templateId) ?? '' }))
    .filter((m) => matches(`${m.userName} ${m.loanReference ?? ''} ${m.templateName}`, q));
  return wait(paginate(sortRows(rows, query, { sentAt: (m) => m.sentAt, user: (m) => m.userName, template: (m) => m.templateName }, 'sentAt'), query));
}

// --- Team ------------------------------------------------------------------ GET /team
export const listTeam = async () => wait(db.team);

export async function inviteMember(member: { name: string; email: string; role: TeamRole }) {
  const email = member.email.trim().toLowerCase();
  if (db.team.some((m) => m.email === email)) throw new Error('Cette adresse fait déjà partie de l’équipe.');
  db.team.push({ id: newId(), name: member.name.trim(), email, role: member.role, status: 'invited', lastActiveAt: null });
  record('team', 'A invité un membre', member.name.trim(), '/equipe');
  return wait(true, 300);
}

/** There is always someone left who can manage the team. */
const lastAdmin = (id: string) => !db.team.some((m) => m.id !== id && m.role === 'admin' && m.status === 'active');

export async function setMemberRole(id: string, role: TeamRole) {
  const m = db.team.find((x) => x.id === id);
  if (!m) throw new Error('Cette personne ne fait plus partie de l’équipe.');
  if (m.role === 'admin' && role !== 'admin' && lastAdmin(id)) throw new Error('Il faut garder au moins un administrateur.');
  m.role = role;
  record('team', 'A changé un rôle', m.name, '/equipe');
  return wait(m, 220);
}

export async function removeMember(id: string) {
  const m = db.team.find((x) => x.id === id);
  if (!m) return wait(true);
  if (m.role === 'admin' && lastAdmin(id)) throw new Error('Il faut garder au moins un administrateur.');
  db.team = db.team.filter((x) => x.id !== id);
  for (const t of db.tickets) if (t.assigneeId === id) t.assigneeId = null;
  record('team', 'A retiré un membre', m.name, '/equipe');
  return wait(true, 260);
}

/** Demo only: the person who signs in joins the team, so that they can be given requests. */
export function joinTeam(email: string, name: string): TeamRole {
  const known = db.team.find((m) => m.email === email);
  if (known) {
    known.status = 'active';
    known.lastActiveAt = nowIso();
    return known.role;
  }
  db.team.unshift({ id: newId(), name, email, role: 'admin', status: 'active', lastActiveAt: nowIso() });
  return 'admin';
}
export const memberByEmail = (email: string) => db.team.find((m) => m.email === email) ?? null;

// --- Log -------------------------------------------------------------------- GET /audit
export type AuditQuery = ListQuery & { area?: AuditArea | 'all'; actor?: string };

const findAudit = ({ q, area = 'all', actor = 'all', ...query }: AuditQuery) =>
  sortRows(
    db.audit.filter((a) => (area === 'all' || a.area === area) && (actor === 'all' || a.actor === actor)).filter((a) => matches(`${a.actor} ${a.action} ${a.target}`, q)),
    query,
    { at: (a) => a.at, actor: (a) => a.actor, action: (a) => a.action },
    'at',
  );

export async function listAudit(query: AuditQuery = {}) {
  return wait({ ...paginate(findAudit(query), query), actors: [...new Set([...db.audit.map((a) => a.actor), currentActor()])].sort() });
}
export const exportAudit = async (query: AuditQuery) => {
  const rows = findAudit(query);
  record('settings', 'A exporté le journal', `${rows.length} actions`, '/journal');
  return wait(rows);
};

// --- Settings ----------------------------------------------------------- GET /settings
export const getSettings = async () => wait(db.settings);

export async function saveRules(change: Pick<Settings, 'maxAmount' | 'minAmount' | 'maxMonths' | 'supportEmail'>) {
  Object.assign(db.settings, change);
  record('settings', 'A modifié les règles de prêt', 'Règles de prêt', '/parametres');
  return wait(db.settings, 260);
}

export async function saveFaq(entry: Omit<FaqEntry, 'id'> & { id?: string }) {
  const known = db.settings.faq.find((f) => f.id === entry.id);
  if (known) Object.assign(known, entry);
  else db.settings.faq.push({ ...entry, id: newId() });
  record('settings', known ? 'A modifié une question de la FAQ' : 'A ajouté une question à la FAQ', entry.question, '/parametres?onglet=faq');
  return wait(true, 220);
}

export async function deleteFaq(id: string) {
  const entry = db.settings.faq.find((f) => f.id === id);
  db.settings.faq = db.settings.faq.filter((f) => f.id !== id);
  record('settings', 'A supprimé une question de la FAQ', entry?.question ?? '', '/parametres?onglet=faq');
  return wait(true, 220);
}

export async function setLegalStatus(id: string, status: LegalText['status']) {
  const text = db.settings.legal.find((l) => l.id === id);
  if (text) {
    text.status = status;
    text.updatedAt = nowIso();
    record('settings', 'A changé le statut d’un texte légal', text.name, '/parametres?onglet=legal');
  }
  return wait(true, 220);
}

export function resetDemo() {
  reset();
  return wait(true, 200);
}
