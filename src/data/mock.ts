// Demo data of the back office, until Dashboard-Back serves the real thing.
// Generated with a seeded random: the same people and loans on every load, dated around today.
// Everybody here is invented.
import faq from './faq.json';
import type {
  AuditArea,
  AuditEntry,
  ChangeRequest,
  Invitation,
  Loan,
  LoanStatus,
  MessageTemplate,
  Repayment,
  RepaymentFrequency,
  SentMessage,
  Settings,
  TeamMember,
  Ticket,
  TicketCategory,
  TicketMessage,
  UserProfile,
  UserRole,
  WaitlistEntry,
} from '@/types';

export interface Database {
  users: UserProfile[];
  loans: Loan[];
  repayments: Repayment[];
  changes: ChangeRequest[];
  invitations: Invitation[];
  tickets: Ticket[];
  templates: MessageTemplate[];
  sent: SentMessage[];
  team: TeamMember[];
  audit: AuditEntry[];
  waitlist: WaitlistEntry[];
  settings: Settings;
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let rand = mulberry32(20261207);
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
/** picks a key by weight: { a: 3, b: 1 } gives "a" three times out of four */
const weighted = <K extends string>(weights: Record<K, number>): K => {
  const entries = Object.entries(weights) as [K, number][];
  let r = rand() * entries.reduce((s, [, w]) => s + w, 0);
  for (const [k, w] of entries) {
    r -= w;
    if (r <= 0) return k;
  }
  return entries[0][0];
};
const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(rand() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

const DAY = 86_400_000;
const NOW = Date.now();
const daysAgo = (d: number, hours = int(8, 21)) => {
  const t = new Date(NOW - d * DAY);
  t.setHours(hours, int(0, 59), 0, 0);
  // today: never later than now
  return t.getTime() > NOW ? new Date(NOW - int(5, 600) * 60_000) : t;
};
const iso = (d: Date) => d.toISOString();

const FIRST = [
  'Camille', 'Léa', 'Manon', 'Chloé', 'Inès', 'Sarah', 'Emma', 'Jade', 'Louise', 'Yasmine', 'Clara', 'Lina',
  'Nora', 'Amira', 'Julie', 'Anaïs', 'Thomas', 'Lucas', 'Hugo', 'Nathan', 'Karim', 'Mehdi', 'Louis', 'Jules',
  'Adam', 'Rayan', 'Théo', 'Maxime', 'Antoine', 'Yanis', 'Samuel', 'Bilal', 'Paul', 'Quentin', 'Sofiane', 'Élise',
];
const LAST = [
  'Martin', 'Bernard', 'Dubois', 'Durand', 'Lefebvre', 'Moreau', 'Laurent', 'Simon', 'Michel', 'Garcia', 'Roux',
  'Fontaine', 'Benali', 'Haddad', 'Mercier', 'Blanc', 'Guerin', 'Boyer', 'Chevalier', 'Faure', 'Rousseau',
  'Nguyen', 'Diallo', 'Lambert', 'Bonnet', 'Girard', 'Morel', 'Perrin', 'Mathieu', 'Traoré', 'Ferreira',
];
const CITIES = ['Paris', 'Lyon', 'Marseille', 'Toulouse', 'Lille', 'Nantes', 'Bordeaux', 'Strasbourg', 'Rennes', 'Montpellier', 'Nice', 'Grenoble'];
const PURPOSES = [
  'Dépannage de fin de mois',
  'Réparation de la voiture',
  'Caution de l’appartement',
  'Frais de rentrée',
  'Billet de train pour les fêtes',
  'Permis de conduire',
  'Ordinateur pour le travail',
  'Frais de mariage',
  'Soins dentaires',
  'Déménagement',
  'Facture d’électricité',
  'Lancement d’une activité',
];

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();


/** `h` hours later. What would fall in the future is drawn again between the two dates. */
const hoursAfter = (from: Date | string, h: number) => {
  const start = new Date(from).getTime();
  const at = start + h * 3_600_000;
  if (at < NOW) return new Date(at);
  return new Date(start < NOW ? start + rand() * (NOW - start) : NOW - int(20, 900) * 60_000);
};
const time = (v: string | null) => (v ? new Date(v).getTime() : 0);

// --- Users ---
function makeUsers(): UserProfile[] {
  return Array.from({ length: 176 }, (_, i) => {
    const firstName = pick(FIRST);
    const lastName = pick(LAST);
    // the first ones have been here for a year: they carry the oldest loans
    const created = daysAgo(i < 34 ? int(335, 365) : int(0, 330));
    return {
      id: uuid(),
      email: `${slug(firstName)}.${slug(lastName)}${int(1, 99)}@example.com`,
      firstName,
      lastName,
      role: weighted<UserRole>({ both: 45, lender: 28, borrower: 27 }),
      phoneNumber: rand() < 0.8 ? `+33 6 ${int(10, 99)} ${int(10, 99)} ${int(10, 99)} ${int(10, 99)}` : null,
      city: pick(CITIES),
      status: rand() < 0.03 ? 'suspended' : 'active',
      joinedVia: rand() < 0.62 ? 'invitation' : 'direct',
      deletionRequestedAt: null,
      lastActiveAt: iso(
        rand() < 0.8
          ? new Date(Math.max(created.getTime(), NOW - Math.pow(rand(), 2) * 30 * DAY))
          : hoursAfter(created, int(0, 72)),
      ),
      createdAt: iso(created),
      updatedAt: iso(created),
    };
  });
}

// --- Loans and their repayments ---
const COUNT: Record<RepaymentFrequency, () => number> = {
  weekly: () => int(4, 8),
  biweekly: () => int(3, 6),
  monthly: () => int(2, 9),
  'lump-sum': () => 1,
};
const STEP: Record<RepaymentFrequency, number> = { weekly: 7, biweekly: 14, monthly: 30, 'lump-sum': 60 };
/** the statuses that come before the money moves */
const EARLY: LoanStatus[] = ['pending', 'negotiating', 'accepted', 'declined', 'cancelled'];

function makeLoans(users: UserProfile[]) {
  const loans: Loan[] = [];
  const repayments: Repayment[] = [];

  for (let i = 0; i < 236; i++) {
    const status = weighted<LoanStatus>({
      active: 36, completed: 27, late: 6, pending: 9, negotiating: 6, accepted: 5, declined: 7, cancelled: 4,
    });
    const frequency = weighted<RepaymentFrequency>({ monthly: 64, biweekly: 12, weekly: 8, 'lump-sum': 16 });
    const n = COUNT[frequency]();
    const step = STEP[frequency];
    const span = n * step;
    const amount = Math.max(30, Math.min(1500, Math.round((int(60, 1500) * (rand() < 0.6 ? 0.5 : 1)) / 10) * 10));

    // a loan already paid back started long ago, a proposal is recent
    const created = daysAgo(
      status === 'completed' ? int(span + 6, Math.max(span + 12, 325))
      : status === 'pending' || status === 'negotiating' || status === 'accepted' ? int(0, 16)
      : status === 'declined' || status === 'cancelled' ? int(2, 300)
      : int(Math.round(step * 1.2) + 5, Math.max(Math.round(step * 1.4) + 5, Math.min(325, span - 1))),
    );
    const known = users.filter((u) => time(u.createdAt) < created.getTime());
    const lender = pick(known.filter((u) => u.role !== 'borrower'));
    const borrower = pick(known.filter((u) => u.role !== 'lender' && u.id !== lender.id));

    const agreed = !['pending', 'negotiating', 'declined', 'cancelled'].includes(status);
    const acceptedAt = agreed ? hoursAfter(created, int(2, 40)) : null;
    const sentAt = acceptedAt && (!EARLY.includes(status) || rand() < 0.45) ? hoursAfter(acceptedAt, int(1, 30)) : null;
    const started = sentAt && !EARLY.includes(status) ? hoursAfter(sentAt, int(1, 20)) : null;
    const closed = status === 'declined' || status === 'cancelled' ? hoursAfter(created, int(4, 60)) : null;

    const loan: Loan = {
      id: uuid(),
      reference: `TL-${String(1040 + i).padStart(5, '0')}`,
      borrowerId: borrower.id,
      lenderId: lender.id,
      initiatorId: rand() < 0.65 ? borrower.id : lender.id,
      amount: { amount, currency: 'EUR' },
      purpose: pick(PURPOSES),
      status,
      rescheduled: false,
      frequency,
      acceptedAt: acceptedAt && iso(acceptedAt),
      sentAt: sentAt && iso(sentAt),
      startDate: started && iso(started),
      endDate: started && iso(new Date(started.getTime() + span * DAY)),
      closedAt: closed && iso(closed),
      createdAt: iso(created),
      updatedAt: iso(closed ?? started ?? acceptedAt ?? created),
    };
    loans.push(loan);
    if (!started) continue;

    const base = Math.floor(amount / n);
    const own: Repayment[] = Array.from({ length: n }, (_, k) => {
      const due = new Date(started.getTime() + (k + 1) * step * DAY);
      const paid = status === 'completed' || due.getTime() < NOW;
      const paidAt = hoursAfter(due, rand() < 0.86 ? int(-70, 40) : int(50, 150));
      return {
        id: uuid(),
        loanId: loan.id,
        rank: k + 1,
        dueDate: iso(due),
        declaredAt: paid ? iso(hoursAfter(paidAt, -int(1, 30))) : null,
        paidAt: paid ? iso(paidAt) : null,
        amount: { amount: k === n - 1 ? amount - base * (n - 1) : base, currency: 'EUR' },
        status: paid ? 'paid' : 'scheduled',
      };
    });

    const past = own.filter((r) => r.status === 'paid');
    if (status === 'late') {
      // the last one that was due is missing; now and then the lender says it never arrived
      const missing = past[past.length - 1] ?? own[0];
      if (time(missing.dueDate) > NOW) missing.dueDate = iso(daysAgo(int(2, 12)));
      missing.paidAt = null;
      missing.status = rand() < 0.35 ? 'refused' : 'late';
      missing.declaredAt = missing.status === 'refused' ? iso(hoursAfter(missing.dueDate, int(2, 60))) : null;
    } else if (status === 'active' && rand() < 0.3) {
      // paid by the borrower, not confirmed by the lender yet
      const recent = past[past.length - 1];
      const target = recent && NOW - time(recent.dueDate) < 9 * DAY ? recent : own.find((r) => r.status === 'scheduled');
      if (target) {
        target.status = 'declared';
        target.paidAt = null;
        target.declaredAt = iso(daysAgo(int(0, 5)));
      }
    }
    if (status === 'completed') loan.closedAt = own[own.length - 1].paidAt;
    repayments.push(...own);
  }
  return { loans, repayments };
}

// --- Changes asked on a loan in progress ---
const REASONS = [
  'Salaire versé plus tard ce mois-ci',
  'Une dépense imprévue pour la voiture',
  'Changement de travail, première paie le mois prochain',
  'Facture d’énergie plus élevée que prévu',
  'Arrêt maladie, revenus en baisse ce mois-ci',
];
const EARLY_REASONS = ['Prime reçue, je préfère tout solder', 'J’ai pu mettre de côté plus vite que prévu', 'Remboursement d’impôts reçu'];

function makeChanges(loans: Loan[], repayments: Repayment[]): ChangeRequest[] {
  const out: ChangeRequest[] = [];
  const next = (loan: Loan) => repayments.find((r) => r.loanId === loan.id && (r.status === 'scheduled' || r.status === 'late'));
  const open = loans.filter((l) => (l.status === 'active' || l.status === 'late') && next(l));
  const shuffled = [...open].sort((a, b) => a.id.localeCompare(b.id)).slice(0, 34);

  shuffled.forEach((loan, i) => {
    const kind = i % 4 === 3 ? 'early' : 'reschedule';
    const due = next(loan)!;
    const status = i < 9 ? 'pending' : rand() < 0.78 ? 'accepted' : 'declined';
    const created = status === 'pending' ? daysAgo(int(0, 6)) : new Date(Math.max(time(loan.startDate) + DAY, daysAgo(int(7, 100)).getTime()));
    const current = status === 'pending' ? new Date(due.dueDate) : new Date(created.getTime() + int(2, 9) * DAY);
    out.push({
      id: uuid(),
      loanId: loan.id,
      kind,
      requestedBy: loan.borrowerId,
      reason: pick(kind === 'early' ? EARLY_REASONS : REASONS),
      currentDate: iso(kind === 'early' && loan.endDate ? new Date(loan.endDate) : current),
      proposedDate: iso(kind === 'early' ? new Date(NOW + int(1, 6) * DAY) : new Date(Math.max(current.getTime(), created.getTime()) + pick([7, 10, 14, 30]) * DAY)),
      status,
      createdAt: iso(created),
      decidedAt: status === 'pending' ? null : iso(hoursAfter(created, int(2, 60))),
    });
    if (kind === 'reschedule' && status === 'accepted') loan.rescheduled = true;
  });
  return out;
}

// --- Invitations ---
function makeInvitations(users: UserProfile[]): Invitation[] {
  const joined = users
    .filter((u) => u.joinedVia === 'invitation')
    .map((u) => {
      const openedAt = hoursAfter(u.createdAt, -int(0, 4));
      const sent = hoursAfter(openedAt, -int(1, 70));
      const from = users.filter((x) => time(x.createdAt) < sent.getTime());
      return { id: uuid(), fromUserId: (from.length ? pick(from) : users[0]).id, sentAt: iso(sent), openedAt: iso(openedAt), joinedAt: u.createdAt };
    });
  const lost = Array.from({ length: 78 }, () => {
    const sent = daysAgo(int(0, 330));
    return { id: uuid(), fromUserId: pick(users).id, sentAt: iso(sent), openedAt: rand() < 0.5 ? iso(hoursAfter(sent, int(1, 50))) : null, joinedAt: null };
  });
  return [...joined, ...lost];
}

// --- Team (invented people) ---
function makeTeam(): TeamMember[] {
  return [
    { id: 'team-1', name: 'Inès Caron', email: 'ines.caron@example.com', role: 'support', status: 'active', lastActiveAt: iso(daysAgo(0)) },
    { id: 'team-2', name: 'Marc Vidal', email: 'marc.vidal@example.com', role: 'admin', status: 'active', lastActiveAt: iso(daysAgo(1)) },
    { id: 'team-3', name: 'Sonia Petit', email: 'sonia.petit@example.com', role: 'viewer', status: 'active', lastActiveAt: iso(daysAgo(6)) },
  ];
}

// --- Support ---
type Scenario = { category: TicketCategory; subject: string; text: string; reply?: string; note?: string };
const SCENARIOS: Scenario[] = [
  { category: 'disagreement', subject: 'Un remboursement marqué comme non reçu', text: 'J’ai fait le virement vendredi mais mon ami dit qu’il ne l’a pas reçu. L’app affiche « non reçu ». Qu’est-ce que je dois faire ?', reply: 'Bonjour, tillit ne voit pas les virements et ne peut pas trancher. Le plus simple est d’envoyer à ton ami le justificatif de ta banque. S’il retrouve le virement, il pourra le confirmer dans l’app.' },
  { category: 'question', subject: 'Changer la date d’un remboursement', text: 'Bonjour, mon salaire tombe le 5 et l’échéance est le 1er. Comment proposer une autre date ?', reply: 'Bonjour ! Ouvre le prêt, puis « Proposer une autre date ». Ton proche reçoit la demande et la date change dès qu’il accepte.' },
  { category: 'bug', subject: 'La notification ouvre une page blanche', text: 'Quand je touche le rappel, l’application s’ouvre sur une page blanche. Je dois la fermer et la rouvrir.', note: 'Reproduit sur Android 14, transmis à l’équipe technique.' },
  { category: 'account', subject: 'Supprimer mon compte', text: 'Bonjour, je n’utilise plus l’application. Pouvez-vous supprimer mon compte et mes données ?' },
  { category: 'question', subject: 'Mon proche n’a pas reçu l’invitation', text: 'J’ai envoyé une proposition à ma sœur hier, elle ne trouve pas le message. Je peux la renvoyer ?', reply: 'Oui : ouvre le prêt et touche « Renvoyer le lien ». Elle peut aussi vérifier ses messages indésirables.' },
  { category: 'disagreement', subject: 'Le montant ne correspond pas à notre accord', text: 'On s’était mis d’accord sur moins que ce qui est affiché dans le prêt. Je l’ai accepté trop vite. Comment corriger ?', note: 'Les deux doivent être d’accord pour changer. Ne pas modifier à leur place.' },
  { category: 'bug', subject: 'Le code de vérification n’arrive pas', text: 'J’ai demandé le code trois fois, je ne reçois aucun e-mail.', reply: 'Bonjour, l’adresse semblait contenir une faute de frappe. Tu peux la corriger depuis l’écran de connexion.' },
  { category: 'question', subject: 'Rembourser en une seule fois', text: 'J’ai reçu une prime, je voudrais tout rembourser maintenant. C’est possible ?', reply: 'Bien sûr. Dans le prêt, choisis « Rembourser plus tôt ». Ton proche confirmera quand il aura reçu l’argent.' },
  { category: 'account', subject: 'Changer mon adresse e-mail', text: 'J’ai changé d’adresse e-mail. Comment garder mon compte et mes prêts ?' },
  { category: 'question', subject: 'Est-ce que tillit garantit le prêt ?', text: 'Si mon cousin ne rembourse pas, est-ce que tillit me rend l’argent ?', reply: 'Non. tillit aide à fixer un cadre et envoie les rappels, mais ne garantit pas le remboursement et ne détient jamais l’argent.' },
  { category: 'disagreement', subject: 'Mon ami ne répond plus aux rappels', text: 'L’échéance est passée depuis deux semaines et il ne répond plus. Je ne veux pas me fâcher. Vous pouvez faire quelque chose ?' },
];

function makeTickets(users: UserProfile[], loans: Loan[], repayments: Repayment[], team: TeamMember[]): Ticket[] {
  const refused = loans.filter((l) => repayments.some((r) => r.loanId === l.id && r.status === 'refused'));
  const late = loans.filter((l) => l.status === 'late');
  const running = loans.filter((l) => l.status === 'active');
  const support = team[0];

  return Array.from({ length: 27 }, (_, i) => {
    const sc = SCENARIOS[i % SCENARIOS.length];
    const pool = sc.category === 'disagreement' ? (refused.length ? refused : late) : running;
    const loan = sc.category === 'account' || sc.category === 'bug' ? null : pick(i === 10 ? late : pool);
    const user = users.find((u) => u.id === loan?.borrowerId) ?? pick(users.filter((u) => u.status === 'active'));
    const status: Ticket['status'] = i < 7 ? 'open' : i < 11 ? 'waiting' : 'closed';
    const created = daysAgo(status === 'open' ? int(0, 3) : status === 'waiting' ? int(2, 7) : int(8, 70));
    const messages: TicketMessage[] = [{ id: uuid(), from: 'user', author: '', text: sc.text, at: iso(created) }];
    if (status !== 'open') {
      if (sc.note) messages.push({ id: uuid(), from: 'note', author: support.name, text: sc.note, at: iso(hoursAfter(created, 2)) });
      messages.push({
        id: uuid(),
        from: 'team',
        author: support.name,
        text: sc.reply ?? 'Bonjour, merci pour ton message. On regarde et on revient vers toi très vite.',
        at: iso(hoursAfter(created, int(3, 20))),
      });
    }
    if (sc.category === 'account' && sc.subject.startsWith('Supprimer') && status !== 'closed') user.deletionRequestedAt = iso(created);
    return {
      id: uuid(),
      reference: `SU-${String(301 + i)}`,
      userId: user.id,
      loanId: loan?.id ?? null,
      category: sc.category,
      subject: sc.subject,
      status,
      assigneeId: status === 'open' ? null : support.id,
      messages,
      createdAt: iso(created),
      updatedAt: messages[messages.length - 1].at,
    };
  });
}

// --- Messages ---
const TEMPLATES: MessageTemplate[] = [
  { id: 'invitation', name: 'Invitation d’un proche', moment: 'Dès qu’un prêt est proposé', channel: 'email', title: '{prenom} te propose un cadre pour un prêt', body: '{prenom} a préparé un prêt de {montant}. Regarde les dates, puis accepte ou propose autre chose.', enabled: true },
  { id: 'accepted', name: 'Prêt accepté', moment: 'Quand les deux sont d’accord', channel: 'push', title: 'C’est d’accord !', body: 'Le prêt de {montant} est accepté. Il reste à confirmer le versement.', enabled: true },
  { id: 'before', name: 'Échéance qui approche', moment: '2 jours avant l’échéance', channel: 'push', title: 'Petit rappel pour le {date}', body: 'Un remboursement de {montant} est prévu avec {prenom}.', enabled: true },
  { id: 'day', name: 'Jour de l’échéance', moment: 'Le jour même', channel: 'push', title: 'C’est aujourd’hui', body: 'Le remboursement de {montant} à {prenom} est prévu aujourd’hui. Pense à le déclarer une fois fait.', enabled: true },
  { id: 'j2', name: 'Relance J+2', moment: '2 jours après l’échéance', channel: 'push', title: 'Un oubli, peut-être ?', body: 'Le remboursement de {montant} n’est pas encore déclaré. Si tu l’as fait, dis-le nous en un geste.', enabled: true },
  { id: 'j4', name: 'Relance J+4', moment: '4 jours après l’échéance', channel: 'push', title: 'Besoin de décaler ?', body: 'Si la date ne convient plus, tu peux en proposer une autre à {prenom}.', enabled: true },
  { id: 'j7', name: 'Relance J+7', moment: '7 jours après l’échéance', channel: 'email', title: 'Faire le point avec {prenom}', body: 'L’échéance du {date} est passée d’une semaine. Un message ou une nouvelle date suffit souvent à rassurer.', enabled: true },
  { id: 'declared', name: 'Remboursement à confirmer', moment: 'Quand l’emprunteur déclare', channel: 'push', title: '{prenom} t’a remboursé', body: 'Vérifie ton compte, puis confirme les {montant} reçus.', enabled: true },
  { id: 'change', name: 'Nouvelle date proposée', moment: 'Quand une date est demandée', channel: 'push', title: '{prenom} propose une autre date', body: 'Regarde la nouvelle date, puis accepte ou refuse.', enabled: true },
  { id: 'closed', name: 'Prêt terminé', moment: 'Au dernier remboursement confirmé', channel: 'email', title: 'C’est remboursé, bravo à vous deux', body: 'Le prêt de {montant} est terminé. Merci pour votre confiance.', enabled: true },
];

function makeSent(loans: Loan[], repayments: Repayment[]): SentMessage[] {
  const out: SentMessage[] = [];
  const byId = new Map(loans.map((l) => [l.id, l]));
  const add = (templateId: string, loan: Loan, to: string, at: number) => {
    if (at > NOW || at < NOW - 45 * DAY) return;
    out.push({
      id: uuid(),
      templateId,
      userId: to,
      loanId: loan.id,
      channel: TEMPLATES.find((x) => x.id === templateId)!.channel,
      status: weighted({ opened: 66, delivered: 30, failed: 4 }),
      sentAt: iso(new Date(at)),
    });
  };
  for (const l of loans) {
    add('invitation', l, l.initiatorId === l.lenderId ? l.borrowerId : l.lenderId, time(l.createdAt) + 60_000);
    if (l.acceptedAt) add('accepted', l, l.borrowerId, time(l.acceptedAt));
    if (l.status === 'completed' && l.closedAt) add('closed', l, l.lenderId, time(l.closedAt));
  }
  for (const r of repayments) {
    const l = byId.get(r.loanId)!;
    const due = time(r.dueDate);
    add('before', l, l.borrowerId, due - 2 * DAY);
    if (!r.declaredAt || time(r.declaredAt) > due) add('day', l, l.borrowerId, due);
    if (r.declaredAt) add('declared', l, l.lenderId, time(r.declaredAt));
    if (r.status === 'late') {
      add('j2', l, l.borrowerId, due + 2 * DAY);
      add('j4', l, l.borrowerId, due + 4 * DAY);
      add('j7', l, l.borrowerId, due + 7 * DAY);
    }
  }
  return out;
}

// --- What the team did ---
function makeAudit(db: Pick<Database, 'loans' | 'tickets' | 'team'>): AuditEntry[] {
  const support = db.team[0].name;
  const admin = db.team[1].name;
  const entry = (at: string, actor: string, area: AuditArea, action: string, target: string, to: string | null): AuditEntry => ({ id: uuid(), at, actor, area, action, target, to });
  const answered = db.tickets
    .filter((x) => x.status !== 'open')
    .map((x) => entry(x.updatedAt, support, 'support', x.status === 'closed' ? 'A répondu et fermé la demande' : 'A répondu à la demande', x.reference, `/support/${x.id}`));
  const reminded = db.loans
    .filter((l) => l.status === 'late')
    .slice(0, 9)
    .map((l) => entry(iso(daysAgo(int(1, 9))), support, 'loans', 'A envoyé un rappel', l.reference, `/prets/${l.id}`));
  return [
    ...answered,
    ...reminded,
    entry(iso(daysAgo(12)), admin, 'team', 'A invité un membre', 'Sonia Petit', '/equipe'),
    entry(iso(daysAgo(15)), admin, 'settings', 'A modifié une question de la FAQ', 'FAQ', '/parametres?onglet=faq'),
    entry(iso(daysAgo(18)), admin, 'waitlist', 'A exporté la liste d’attente', 'Liste d’attente', '/liste-attente'),
    entry(iso(daysAgo(21)), admin, 'messages', 'A modifié un message', 'Relance J+4', '/relances'),
  ];
}

// --- Waiting list ---
function makeWaitlist(): WaitlistEntry[] {
  return Array.from({ length: 412 }, () => {
    const firstName = pick(FIRST);
    // more sign-ups lately: the days are drawn closer to today
    const created = daysAgo(Math.floor(Math.pow(rand(), 1.6) * 120));
    return {
      id: uuid(),
      email: `${slug(firstName)}.${slug(pick(LAST))}${int(1, 999)}@example.com`,
      firstName,
      source: weighted({ Site: 62, Blog: 18, Parrainage: 14, Partenaire: 6 }),
      createdAt: iso(created),
      invitedAt: rand() < 0.16 ? iso(hoursAfter(created, int(3, 20) * 24)) : null,
    };
  });
}

function makeSettings(): Settings {
  return {
    maxAmount: 1500,
    minAmount: 10,
    maxMonths: 12,
    supportEmail: 'support@example.com',
    faq: faq.map((x, i) => ({ id: `faq-${i + 1}`, ...x, published: true })),
    legal: [
      { id: 'mentions', name: 'Mentions légales', status: 'missing', todo: ['SIREN ou SIRET et greffe', 'Nom de l’éditeur à confirmer', 'Hébergeur : remplacer Netlify par l’hébergeur actuel'], updatedAt: iso(daysAgo(21)) },
      { id: 'confidentialite', name: 'Confidentialité', status: 'missing', todo: ['Durée de conservation des données', 'Liste des sous-traitants à mettre à jour'], updatedAt: iso(daysAgo(21)) },
      { id: 'conditions', name: 'Conditions d’utilisation', status: 'review', todo: ['Relecture par un juriste'], updatedAt: iso(daysAgo(21)) },
      { id: 'cookies', name: 'Cookies', status: 'missing', todo: ['La page n’existe pas encore sur le site'], updatedAt: iso(daysAgo(21)) },
    ],
  };
}

/** Builds the whole demo. Called once, or again when the demo is reset. */
export function seed(): Database {
  rand = mulberry32(20261207);
  const users = makeUsers();
  const { loans, repayments } = makeLoans(users);
  const changes = makeChanges(loans, repayments);
  const invitations = makeInvitations(users);
  const team = makeTeam();
  const tickets = makeTickets(users, loans, repayments, team);
  const sent = makeSent(loans, repayments);
  const audit = makeAudit({ loans, tickets, team });
  return {
    users,
    loans,
    repayments,
    changes,
    invitations,
    tickets,
    templates: structuredClone(TEMPLATES),
    sent,
    team,
    audit,
    waitlist: makeWaitlist(),
    settings: makeSettings(),
  };
}
