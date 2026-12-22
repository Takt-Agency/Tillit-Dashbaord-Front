// French wording and tone of every status. A tone is never shown alone: the badge carries the label.
import type {
  AccountStatus,
  AuditArea,
  ChangeRequest,
  ChangeStatus,
  Channel,
  LegalText,
  LoanStatus,
  RepaymentFrequency,
  RepaymentStatus,
  SentMessage,
  TeamRole,
  TicketCategory,
  TicketStatus,
  UserRole,
} from '@/types';

export type Tone = 'neutral' | 'violet' | 'green' | 'amber' | 'coral';
type Label = { label: string; tone: Tone };

export const LOAN_STATUS: Record<LoanStatus, Label & { hint: string }> = {
  pending: { label: 'Proposé', tone: 'violet', hint: 'Envoyé, le proche n’a pas encore répondu' },
  negotiating: { label: 'En négociation', tone: 'amber', hint: 'Une contre-proposition est en cours' },
  accepted: { label: 'Accepté', tone: 'violet', hint: 'Accord des deux, versement à confirmer' },
  active: { label: 'Actif', tone: 'green', hint: 'Versement confirmé, les remboursements suivent' },
  late: { label: 'En retard', tone: 'coral', hint: 'Une échéance est dépassée' },
  completed: { label: 'Clôturé', tone: 'neutral', hint: 'Tout est remboursé' },
  declined: { label: 'Refusé', tone: 'neutral', hint: 'Le proche n’a pas accepté' },
  cancelled: { label: 'Annulé', tone: 'neutral', hint: 'Retiré avant l’accord' },
};

/** the loans still followed: the money arrived, repayments are expected */
export const IN_PROGRESS: LoanStatus[] = ['active', 'late'];

export const REPAYMENT_STATUS: Record<RepaymentStatus, Label> = {
  scheduled: { label: 'À venir', tone: 'neutral' },
  declared: { label: 'À confirmer', tone: 'amber' },
  paid: { label: 'Confirmé', tone: 'green' },
  refused: { label: 'Non reçu', tone: 'coral' },
  late: { label: 'En retard', tone: 'coral' },
};

export const CHANGE_STATUS: Record<ChangeStatus, Label> = {
  pending: { label: 'En attente', tone: 'amber' },
  accepted: { label: 'Acceptée', tone: 'green' },
  declined: { label: 'Refusée', tone: 'neutral' },
};
export const CHANGE_KIND: Record<ChangeRequest['kind'], string> = { reschedule: 'Nouvelle date', early: 'Remboursement anticipé' };

export const ACCOUNT_STATUS: Record<AccountStatus, Label> = {
  active: { label: 'Actif', tone: 'green' },
  suspended: { label: 'Suspendu', tone: 'coral' },
};

export const ROLE: Record<UserRole, string> = { lender: 'Prêteur', borrower: 'Emprunteur', both: 'Les deux' };

export const FREQUENCY: Record<RepaymentFrequency, string> = {
  weekly: 'Chaque semaine',
  biweekly: 'Toutes les deux semaines',
  monthly: 'Chaque mois',
  'lump-sum': 'En une fois',
};

export const TICKET_STATUS: Record<TicketStatus, Label> = {
  open: { label: 'À traiter', tone: 'coral' },
  waiting: { label: 'En attente de réponse', tone: 'amber' },
  closed: { label: 'Fermée', tone: 'neutral' },
};
export const TICKET_CATEGORY: Record<TicketCategory, Label> = {
  question: { label: 'Question', tone: 'violet' },
  bug: { label: 'Problème technique', tone: 'amber' },
  disagreement: { label: 'Désaccord', tone: 'coral' },
  account: { label: 'Compte', tone: 'neutral' },
};

export const CHANNEL: Record<Channel, string> = { push: 'Notification', email: 'E-mail' };
export const SENT_STATUS: Record<SentMessage['status'], Label> = {
  delivered: { label: 'Reçu', tone: 'neutral' },
  opened: { label: 'Ouvert', tone: 'green' },
  failed: { label: 'Échec', tone: 'coral' },
};

export const TEAM_ROLE: Record<TeamRole, { label: string; hint: string }> = {
  admin: { label: 'Administrateur', hint: 'Tout faire, dont gérer l’équipe, les paramètres et les suppressions' },
  support: { label: 'Support', hint: 'Répondre aux demandes, envoyer des rappels, suspendre un compte' },
  viewer: { label: 'Lecture seule', hint: 'Consulter, sans rien modifier ni exporter' },
};

export const AUDIT_AREA: Record<AuditArea, string> = {
  users: 'Utilisateurs',
  loans: 'Prêts',
  support: 'Support',
  messages: 'Relances',
  waitlist: 'Liste d’attente',
  team: 'Équipe',
  settings: 'Paramètres',
};

export const LEGAL_STATUS: Record<LegalText['status'], Label> = {
  missing: { label: 'À compléter', tone: 'coral' },
  review: { label: 'À relire', tone: 'amber' },
  ready: { label: 'Prêt', tone: 'green' },
};
