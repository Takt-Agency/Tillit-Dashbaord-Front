import { Link, useParams } from 'react-router-dom';
import s from './Detail.module.css';
import p from './pages.module.css';
import t from '@/components/ui/table.module.css';
import Icon from '@/components/ui/Icon';
import { Avatar, Badge, Button, Card, cx, EmptyState, ErrorState, Field, PageHeader, Progress, SkeletonRows } from '@/components/ui/Kit';
import { useCan } from '@/lib/auth';
import { formatDate, formatDateTime, formatDay, formatMoney, formatRelative, fullName } from '@/lib/format';
import { CHANGE_KIND, CHANGE_STATUS, FREQUENCY, LOAN_STATUS, REPAYMENT_STATUS, TICKET_STATUS } from '@/lib/labels';
import { useAction } from '@/lib/toast';
import { useAsync, useTitle } from '@/lib/useAsync';
import { getLoan, remind } from '@/services/api';
import type { UserProfile } from '@/types';

function Person({ role, user }: { role: string; user: UserProfile | null }) {
  if (!user)
    return (
      <div className={s.person}>
        <span className={s.personText}>
          <small>{role}</small>
          <strong>Compte supprimé</strong>
        </span>
      </div>
    );
  return (
    <Link to={`/utilisateurs/${user.id}`} className={s.person}>
      <Avatar user={user} size={46} />
      <span className={s.personText}>
        <small>{role}</small>
        <strong>{fullName(user)}</strong>
        <span>{user.email}</span>
      </span>
      {user.status === 'suspended' && <Badge tone="coral">Suspendu</Badge>}
    </Link>
  );
}

export default function LoanDetail() {
  const { id = '' } = useParams();
  const can = useCan();
  const { busy, run } = useAction();
  const { data, loading, error, reload } = useAsync(() => getLoan(id), [id]);
  useTitle(data?.loan.reference ?? 'Prêt');

  if (error) return <ErrorState onRetry={reload} />;
  if (loading && !data) return <SkeletonRows rows={10} />;
  if (!data)
    return (
      <EmptyState
        mascot="preoccupee"
        title="Ce prêt n’existe pas"
        text="Le lien est peut-être incomplet."
        action={
          <Link to="/prets" className={p.cardLink}>
            Retour aux prêts
          </Link>
        }
      />
    );

  const { loan, borrower, lender, repayments, changes, tickets, events } = data;
  const status = LOAN_STATUS[loan.status];
  const refused = repayments.some((r) => r.status === 'refused');
  const declared = repayments.some((r) => r.status === 'declared');
  const stopped = loan.status === 'declined' || loan.status === 'cancelled';

  // who has something to do now, and the message that says it
  const reminder =
    loan.status === 'late' && !refused ? { who: 'borrower' as const, template: 'j4', user: borrower }
    : declared ? { who: 'lender' as const, template: 'declared', user: lender }
    : changes.some((c) => c.status === 'pending') ? { who: 'lender' as const, template: 'change', user: lender }
    : null;

  const steps = [
    { label: 'Proposé', at: loan.createdAt },
    { label: 'Accepté', at: loan.acceptedAt },
    { label: 'Versement confirmé', at: loan.startDate },
    { label: 'Remboursé', at: loan.status === 'completed' ? loan.closedAt : null },
  ];

  return (
    <>
      <PageHeader
        back={{ to: '/prets', label: 'Tous les prêts' }}
        title={
          <span className={s.titleRow}>
            {loan.purpose}
            <Badge tone={status.tone}>{status.label}</Badge>
            {loan.rescheduled && <Badge tone="violet">Réaménagé</Badge>}
          </span>
        }
        lead={`${loan.reference}, proposé ${formatRelative(loan.createdAt)}. ${status.hint}.`}
        actions={
          can('act') &&
          reminder?.user && (
            <Button variant="primary" icon="bell" busy={busy} onClick={() => run(() => remind(loan.id, reminder.who, reminder.template), (name) => `Rappel envoyé à ${name}`)}>
              Envoyer un rappel à {reminder.user.firstName}
            </Button>
          )
        }
      />

      <div className={p.page}>
        {loan.status === 'late' && (
          <div className={cx(p.notice, p.noticeCoral)}>
            <Icon name="alert" size={18} />
            <p>
              {refused
                ? 'L’emprunteur a déclaré un remboursement que le prêteur dit ne pas avoir reçu. tillit ne voit pas les virements et ne tranche pas : propose-leur de comparer leurs relevés.'
                : 'Une échéance est dépassée. tillit ne garantit pas le remboursement : l’emprunteur reçoit des rappels, et peut proposer une autre date.'}
            </p>
          </div>
        )}

        <div className={p.columns}>
          <div className={p.stack}>
            <Card title="L’accord">
              {!stopped && (
                <ol className={s.steps}>
                  {steps.map((x) => (
                    <li key={x.label} className={cx(s.step, x.at && s.stepDone)}>
                      <strong>{x.label}</strong>
                      <small>{x.at ? formatDay(x.at) : 'À venir'}</small>
                    </li>
                  ))}
                </ol>
              )}
              <div className={s.amountRow}>
                <div>
                  <p className={s.amountLabel}>Montant convenu</p>
                  <p className={s.amount}>{formatMoney(loan.amount.amount)}</p>
                </div>
                <div className={s.amountSide}>
                  <p className={s.amountLabel}>Intérêts</p>
                  <p className={s.zero}>0&nbsp;€</p>
                </div>
              </div>
              {repayments.length > 0 && (
                <div className={s.repaid}>
                  <Progress value={loan.paid} max={loan.amount.amount} tone={loan.status === 'late' ? 'coral' : loan.status === 'completed' ? 'green' : 'violet'} />
                  <p>
                    <strong>{formatMoney(loan.paid)}</strong> remboursés, reste {formatMoney(loan.amount.amount - loan.paid)}
                  </p>
                </div>
              )}
              <dl className={p.fields} style={{ marginTop: 20 }}>
                <Field label="Rythme" icon="calendar">
                  {FREQUENCY[loan.frequency]}
                </Field>
                <Field label="Dernière échéance" icon="clock">
                  {formatDate(repayments[repayments.length - 1]?.dueDate)}
                </Field>
              </dl>
            </Card>

            <Card title="Échéancier" flush>
              {repayments.length === 0 ? (
                <p className={p.none}>{stopped ? 'Le prêt n’a pas démarré.' : 'Il s’affiche dès que le versement est confirmé.'}</p>
              ) : (
                <div className={t.wrap}>
                  <table className={t.table} style={{ minWidth: 0 }}>
                    <thead>
                      <tr>
                        <th scope="col">Date prévue</th>
                        <th scope="col" className={t.right}>
                          Montant
                        </th>
                        <th scope="col">Déclaré</th>
                        <th scope="col">Confirmé</th>
                        <th scope="col">Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      {repayments.map((r) => (
                        <tr key={r.id}>
                          <td className={t.nowrap}>
                            {r.rank}. {formatDate(r.dueDate)}
                          </td>
                          <td className={t.right} data-label="Montant">
                            <span className={`${t.strong} num`}>{formatMoney(r.amount.amount)}</span>
                          </td>
                          <td data-label="Déclaré">{r.declaredAt ? formatDay(r.declaredAt) : <span className={t.dash}>—</span>}</td>
                          <td data-label="Confirmé">{r.paidAt ? formatDay(r.paidAt) : <span className={t.dash}>—</span>}</td>
                          <td data-label="Statut">
                            <Badge tone={REPAYMENT_STATUS[r.status].tone}>{REPAYMENT_STATUS[r.status].label}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <div className={p.stack}>
            <Card title="Les deux proches">
              <div className={s.people}>
                <Person role="Prête" user={lender} />
                <Person role="Emprunte" user={borrower} />
              </div>
            </Card>

            {(changes.length > 0 || tickets.length > 0) && (
              <Card title="Demandes" flush>
                <ul className={p.lines}>
                  {changes.map((c) => (
                    <li key={c.id} className={p.line}>
                      <span className={p.lineText}>
                        <strong>{CHANGE_KIND[c.kind]}</strong>
                        <small>
                          {formatDay(c.proposedDate)} au lieu du {formatDay(c.currentDate)}. {c.reason}
                        </small>
                      </span>
                      <Badge tone={CHANGE_STATUS[c.status].tone}>{CHANGE_STATUS[c.status].label}</Badge>
                    </li>
                  ))}
                  {tickets.map((x) => (
                    <li key={x.id}>
                      <Link to={`/support/${x.id}`} className={p.line}>
                        <span className={p.lineText}>
                          <strong>{x.subject}</strong>
                          <small>Support, {x.reference}</small>
                        </span>
                        <Badge tone={TICKET_STATUS[x.status].tone}>{TICKET_STATUS[x.status].label}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            <Card title="Historique">
              <ol className={s.timeline}>
                {events.map((e) => (
                  <li key={e.id} className={s[`event-${e.tone}`]}>
                    <span className={s.eventDot} aria-hidden="true" />
                    <p>{e.label}</p>
                    <time dateTime={e.at}>{formatDateTime(e.at)}</time>
                  </li>
                ))}
              </ol>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
