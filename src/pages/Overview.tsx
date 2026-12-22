import { useState } from 'react';
import { Link } from 'react-router-dom';
import s from './Overview.module.css';
import p from './pages.module.css';
import BarChart from '@/components/charts/BarChart';
import Icon, { type IconName } from '@/components/ui/Icon';
import { Badge, Card, cx, ErrorState, Figures, Segmented, SkeletonRows } from '@/components/ui/Kit';
import { MASCOTS } from '@/components/ui/mascots';
import { useAuth } from '@/lib/auth';
import { formatDay, formatMoney, formatMonth, formatMonthLong, formatNumber, formatRelative } from '@/lib/format';
import { LOAN_STATUS } from '@/lib/labels';
import { pointsOf, trendOf, wholePercent } from '@/lib/trend';
import { useAsync, useTitle } from '@/lib/useAsync';
import { getMetrics, getOverview, type Activity } from '@/services/api';
import { LOAN_STATUSES } from '@/types';

const ACTIVITY_ICON: Record<Activity['kind'], IconName> = { user: 'users', loan: 'loan', repayment: 'check', ticket: 'chat' };
const plural = (n: number, one: string, many = `${one}s`) => (n > 1 ? many : one);

function Task({ to, count, label, detail }: { to: string; count: number; label: string; detail: string }) {
  return (
    <li>
      <Link to={to} className={cx(s.task, count === 0 && s.taskDone)}>
        <span className={s.taskCount}>{count}</span>
        <span className={s.taskText}>
          <strong>{label}</strong>
          <small>{count === 0 ? 'Rien à traiter' : detail}</small>
        </span>
        <Icon name="arrowRight" size={18} />
      </Link>
    </li>
  );
}

/** The 8 indicators of the MVP, over a period, against the one before. */
function Indicators() {
  const [days, setDays] = useState<'7' | '30' | '90'>('30');
  const { data } = useAsync(() => getMetrics(Number(days)), [days]);
  return (
    <>
      <div className={s.sectionHead}>
        <div>
          <h2>Les indicateurs</h2>
          <p>Comparés aux {days} jours précédents</p>
        </div>
        <Segmented
          label="Période"
          value={days}
          onChange={setDays}
          options={[
            { value: '7', label: '7 jours' },
            { value: '30', label: '30 jours' },
            { value: '90', label: '90 jours' },
          ]}
        />
      </div>
      {data ? (
        <Figures
          items={[
            { label: 'Comptes créés', value: formatNumber(data.now.accounts), trend: trendOf(data.now.accounts, data.before.accounts) },
            { label: 'Prêts proposés', value: formatNumber(data.now.proposed), trend: trendOf(data.now.proposed, data.before.proposed) },
            { label: 'Taux d’acceptation', value: wholePercent(data.now.acceptance), trend: pointsOf(data.now.acceptance, data.before.acceptance), detail: `${data.now.accepted} acceptés sur ${data.now.answered} réponses` },
            { label: 'Invitations converties', value: wholePercent(data.now.conversion), trend: pointsOf(data.now.conversion, data.before.conversion), detail: `${data.now.joined} comptes sur ${data.now.invited} invitations` },
            { label: 'Prêts activés', value: formatNumber(data.now.activated), trend: trendOf(data.now.activated, data.before.activated), detail: 'Versement confirmé' },
            { label: 'Remboursements déclarés', value: formatNumber(data.now.declared), trend: trendOf(data.now.declared, data.before.declared), detail: `${data.now.validated} confirmés par le prêteur` },
            { label: 'Demandes de nouvelle date', value: formatNumber(data.now.changes), trend: trendOf(data.now.changes, data.before.changes), good: 'down' },
            { label: 'Deuxième prêt proposé', value: formatNumber(data.now.second), trend: trendOf(data.now.second, data.before.second) },
          ]}
        />
      ) : (
        <Card>
          <SkeletonRows rows={5} />
        </Card>
      )}
    </>
  );
}

export default function Overview() {
  useTitle('Vue d’ensemble');
  const { admin } = useAuth();
  const { data, error, reload } = useAsync(getOverview, []);
  const [measure, setMeasure] = useState<'count' | 'amount'>('count');

  if (error) return <ErrorState onRetry={reload} />;
  if (!data) return <SkeletonRows rows={12} />;

  const { todo } = data;
  const total = todo.late.count + todo.tickets.count + todo.changes.count + todo.deletions.count;
  const mascot = total ? MASCOTS.attentive : MASCOTS.confiante;
  const maxStatus = Math.max(1, ...Object.values(data.status));

  return (
    <div className={p.page}>
      <section className={s.today}>
        <div className={s.arches} aria-hidden="true" />
        <div>
          <h1 className={s.todayTitle}>
            Bonjour {admin?.name}, <em>{total ? 'voici ta journée' : 'tout est à jour'}</em>
          </h1>
          <p className={s.todayText}>
            {total
              ? todo.tickets.disagreements
                ? `${todo.tickets.disagreements} ${plural(todo.tickets.disagreements, 'désaccord')} entre proches ${todo.tickets.disagreements > 1 ? 'attendent' : 'attend'} une réponse. C’est le plus délicat, commence par là.`
                : 'Commence par le support, puis regarde les échéances passées.'
              : 'Aucune demande en attente et aucune échéance dépassée.'}
          </p>
        </div>
        <img className={s.mascot} src={mascot.src} width={mascot.width} height={mascot.height} alt="" />
        <ul className={s.tasks}>
          <Task to="/support" count={todo.tickets.count} label="Support" detail={todo.tickets.disagreements ? `dont ${todo.tickets.disagreements} ${plural(todo.tickets.disagreements, 'désaccord')}` : 'à lire'} />
          <Task to="/prets?statut=late" count={todo.late.count} label={plural(todo.late.count, 'Retard')} detail={`jusqu’à ${todo.late.days} ${plural(todo.late.days, 'jour')}`} />
          <Task to="/reamenagements" count={todo.changes.count} label={plural(todo.changes.count, 'Réaménagement', 'Réaménagements')} detail="en attente du proche" />
          <Task to="/utilisateurs?compte=deletion" count={todo.deletions.count} label={plural(todo.deletions.count, 'Compte à supprimer', 'Comptes à supprimer')} detail="à faire sous un mois" />
        </ul>
      </section>

      <Indicators />

      <div className={p.split}>
        <Card
          title="Prêts proposés"
          hint="Par mois, sur les 12 derniers mois"
          action={
            <Segmented
              label="Mesure"
              value={measure}
              onChange={setMeasure}
              options={[
                { value: 'count', label: 'Nombre' },
                { value: 'amount', label: 'Montant' },
              ]}
            />
          }
        >
          <BarChart
            caption="Prêts proposés par mois"
            data={data.months.map((m) => {
              const d = new Date(m.month);
              return { key: m.month, label: formatMonth(d), value: measure === 'count' ? m.count : m.amount, detail: formatMonthLong(d) };
            })}
            format={measure === 'count' ? formatNumber : formatMoney}
          />
        </Card>

        <Card title="Où en sont les prêts" hint="Depuis le début">
          <ul className={s.status}>
            {LOAN_STATUSES.map((st) => (
              <li key={st}>
                <Link to={`/prets?statut=${st}`} className={s.statusRow}>
                  <span>
                    <Badge tone={LOAN_STATUS[st].tone} title={LOAN_STATUS[st].hint}>
                      {LOAN_STATUS[st].label}
                    </Badge>
                  </span>
                  <span className={s.statusBar} aria-hidden="true">
                    <span style={{ width: `${(data.status[st] / maxStatus) * 100}%` }} />
                  </span>
                  <strong className="num">{data.status[st]}</strong>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className={p.split}>
        <Card
          title="Échéances dépassées"
          hint="Les plus anciennes d’abord"
          action={
            <Link to="/prets?statut=late" className={p.cardLink}>
              Tout voir
            </Link>
          }
          flush
        >
          {data.missing.length === 0 ? (
            <p className={p.none}>Toutes les échéances passées sont confirmées.</p>
          ) : (
            <ul className={p.lines}>
              {data.missing.map((r) => (
                <li key={r.id}>
                  <Link to={`/prets/${r.loanId}`} className={p.line}>
                    <span className={s.days}>
                      <strong>{r.days}</strong>
                      <small>{plural(r.days, 'jour')}</small>
                    </span>
                    <span className={p.lineText}>
                      <strong>{r.borrowerName}</strong>
                      <small>
                        Prévu le {formatDay(r.dueDate)} pour {r.lenderName}
                      </small>
                    </span>
                    {r.status === 'refused' && <Badge tone="coral">Non reçu</Badge>}
                    <span className={`${p.lineEnd} ${s.amount} num`}>{formatMoney(r.amount.amount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Activité récente" flush>
          <ul className={p.lines}>
            {data.activity.map((a) => (
              <li key={a.id}>
                <Link to={a.to} className={p.line}>
                  <span className={cx(s.kind, s[`kind-${a.kind}`])}>
                    <Icon name={ACTIVITY_ICON[a.kind]} size={18} />
                  </span>
                  <span className={p.lineText}>
                    <strong>{a.title}</strong>
                    <small>
                      {a.text}, <time dateTime={a.at}>{formatRelative(a.at)}</time>
                    </small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
