// Domain types of the back office. Loan statuses follow the MVP v2.0 specification.

export type UUID = string;
export type ISODateString = string;
export type Currency = 'EUR';

export interface Money {
  amount: number;
  currency: Currency;
}

// --- Users ---
export type UserRole = 'borrower' | 'lender' | 'both';
/** back office only: an account can be suspended by the team */
export type AccountStatus = 'active' | 'suspended';

export interface UserProfile {
  id: UUID;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: UserRole;
  phoneNumber: string | null;
  city: string | null;
  status: AccountStatus;
  /** how the person arrived: on their own, or through a loan someone sent them */
  joinedVia: 'direct' | 'invitation';
  /** the person asked for their account to be deleted (GDPR: one month to answer) */
  deletionRequestedAt: ISODateString | null;
  lastActiveAt: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// --- Loans ---
export type LoanStatus = 'pending' | 'negotiating' | 'accepted' | 'active' | 'late' | 'completed' | 'declined' | 'cancelled';

export const LOAN_STATUSES: readonly LoanStatus[] = [
  'pending',
  'negotiating',
  'accepted',
  'active',
  'late',
  'completed',
  'declined',
  'cancelled',
] as const;

export type RepaymentFrequency = 'weekly' | 'biweekly' | 'monthly' | 'lump-sum';

export interface Loan {
  id: UUID;
  /** short human reference, shown to the support team */
  reference: string;
  borrowerId: UUID;
  lenderId: UUID;
  /** who proposed the loan */
  initiatorId: UUID;
  amount: Money;
  purpose: string;
  status: LoanStatus;
  /** the schedule was changed at least once, by common agreement */
  rescheduled: boolean;
  frequency: RepaymentFrequency;
  acceptedAt: ISODateString | null;
  /** the lender says the money was sent */
  sentAt: ISODateString | null;
  /** the borrower confirms it arrived: the loan becomes active */
  startDate: ISODateString | null;
  endDate: ISODateString | null;
  closedAt: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/** declared: the borrower says it is paid. paid: the lender confirmed. refused: the lender did not receive it. */
export type RepaymentStatus = 'scheduled' | 'declared' | 'paid' | 'refused' | 'late';

export interface Repayment {
  id: UUID;
  loanId: UUID;
  /** 1 for the first instalment of the loan */
  rank: number;
  dueDate: ISODateString;
  declaredAt: ISODateString | null;
  paidAt: ISODateString | null;
  amount: Money;
  status: RepaymentStatus;
}

/** A step in the life of a loan, for its timeline. */
export interface LoanEvent {
  id: UUID;
  at: ISODateString;
  tone: 'violet' | 'green' | 'amber' | 'coral' | 'neutral';
  label: string;
}

// --- Changes asked on a loan in progress ---
export type ChangeStatus = 'pending' | 'accepted' | 'declined';

export interface ChangeRequest {
  id: UUID;
  loanId: UUID;
  /** reschedule: new dates. early: pay the rest back sooner. */
  kind: 'reschedule' | 'early';
  requestedBy: UUID;
  reason: string;
  currentDate: ISODateString;
  proposedDate: ISODateString;
  status: ChangeStatus;
  createdAt: ISODateString;
  decidedAt: ISODateString | null;
}

// --- Invitations sent with a loan ---
export interface Invitation {
  id: UUID;
  fromUserId: UUID;
  sentAt: ISODateString;
  openedAt: ISODateString | null;
  joinedAt: ISODateString | null;
}

// --- Support ---
export type TicketCategory = 'question' | 'bug' | 'disagreement' | 'account';
export type TicketStatus = 'open' | 'waiting' | 'closed';

export interface TicketMessage {
  id: UUID;
  from: 'user' | 'team' | 'note';
  author: string;
  text: string;
  at: ISODateString;
}

export interface Ticket {
  id: UUID;
  reference: string;
  userId: UUID;
  loanId: UUID | null;
  category: TicketCategory;
  subject: string;
  status: TicketStatus;
  assigneeId: UUID | null;
  messages: TicketMessage[];
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// --- Messages sent by the app ---
export type Channel = 'push' | 'email';

export interface MessageTemplate {
  id: string;
  name: string;
  /** when it leaves, in plain words */
  moment: string;
  channel: Channel;
  title: string;
  body: string;
  enabled: boolean;
}

export interface SentMessage {
  id: UUID;
  templateId: string;
  userId: UUID;
  loanId: UUID | null;
  channel: Channel;
  status: 'delivered' | 'opened' | 'failed';
  sentAt: ISODateString;
}

// --- Team ---
export type TeamRole = 'admin' | 'support' | 'viewer';

export interface TeamMember {
  id: UUID;
  name: string;
  email: string;
  role: TeamRole;
  status: 'active' | 'invited';
  lastActiveAt: ISODateString | null;
}

export type AuditArea = 'users' | 'loans' | 'support' | 'messages' | 'waitlist' | 'team' | 'settings';

export interface AuditEntry {
  id: UUID;
  at: ISODateString;
  actor: string;
  area: AuditArea;
  action: string;
  target: string;
  to: string | null;
}

// --- Settings ---
export interface FaqEntry {
  id: UUID;
  question: string;
  answer: string;
  published: boolean;
}

export interface LegalText {
  id: string;
  name: string;
  status: 'missing' | 'review' | 'ready';
  /** what still has to be written or checked */
  todo: string[];
  updatedAt: ISODateString;
}

export interface Settings {
  maxAmount: number;
  minAmount: number;
  maxMonths: number;
  supportEmail: string;
  faq: FaqEntry[];
  legal: LegalText[];
}

// --- Waiting list (tillitapp.fr) ---
export interface WaitlistEntry {
  id: string;
  email: string;
  firstName: string | null;
  source: string;
  createdAt: ISODateString;
  /** null on the real list too: the site does not record invitations yet */
  invitedAt: ISODateString | null;
}

// --- Lists ---
export type SortDir = 'asc' | 'desc';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
