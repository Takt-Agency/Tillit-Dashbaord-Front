import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import s from './Detail.module.css';
import p from './pages.module.css';
import t from '@/components/ui/table.module.css';
import DataTable, { Two } from '@/components/ui/DataTable';
import Dialog, { DialogActions, DialogText } from '@/components/ui/Dialog';
import Icon from '@/components/ui/Icon';
import { Avatar, Badge, Button, Card, cx, EmptyState, ErrorState, Field, Figures, PageHeader, SkeletonRows } from '@/components/ui/Kit';
import { useCan } from '@/lib/auth';
import { downloadJson } from '@/lib/download';
import { formatDate, formatMoney, formatRelative, fullName } from '@/lib/format';
import { ACCOUNT_STATUS, LOAN_STATUS, ROLE, TICKET_STATUS } from '@/lib/labels';
import { useAction } from '@/lib/toast';
import { useAsync, useTitle } from '@/lib/useAsync';
import { deleteUser, exportUserData, getUser, setUserStatus } from '@/services/api';

export default function UserDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const can = useCan();
  const { busy, run } = useAction();
  const { data, loading, error, reload } = useAsync(() => getUser(id), [id]);
  const [dialog, setDialog] = useState<'suspend' | 'delete' | null>(null);
  useTitle(data ? fullName(data.user) : 'Utilisateur');

  if (error) return <ErrorState onRetry={reload} />;
  if (loading && !data) return <SkeletonRows rows={10} />;
  if (!data)
    return (
      <EmptyState
        mascot="preoccupee"
        title="Ce compte n’existe pas"
        text="Il a peut-être été supprimé."
        action={
          <Link to="/utilisateurs" className={p.cardLink}>
            Retour aux utilisateurs
          </Link>
        }
      />
    );

  const { user, loans, tickets, stats, affected } = data;
  const suspended = user.status === 'suspended';

  const toggle = async () => {
    if (await run(() => setUserStatus(user.id, suspended ? 'active' : 'suspended'), suspended ? 'Compte réactivé' : 'Compte suspendu')) {
      setDialog(null);
      reload();
    }
  };
  const remove = async () => {
    if (await run(() => deleteUser(user.id), 'Compte supprimé')) navigate('/utilisateurs', { replace: true });
  };
  const exportData = () => run(async () => downloadJson(`donnees-${user.id.slice(0, 8)}`, await exportUserData(user.id)), 'Données exportées');

  return (
    <>
      <PageHeader
        back={{ to: '/utilisateurs', label: 'Tous les utilisateurs' }}
        title={
          <span className={s.profile}>
            <Avatar user={user} size={60} />
            {fullName(user)}
          </span>
        }
        actions={
          <>
            {can('export') && (
              <Button icon="download" disabled={busy} onClick={exportData}>
                Exporter ses données
              </Button>
            )}
            {can('act') && (
              <Button icon={suspended ? 'play' : 'pause'} onClick={() => setDialog('suspend')}>
                {suspended ? 'Réactiver' : 'Suspendre'}
              </Button>
            )}
            {can('manage') && (
              <Button variant="danger" icon="trash" onClick={() => setDialog('delete')}>
                Supprimer
              </Button>
            )}
          </>
        }
      >
        <div className={s.badges}>
          <Badge tone={ACCOUNT_STATUS[user.status].tone}>Compte {ACCOUNT_STATUS[user.status].label.toLowerCase()}</Badge>
          <Badge tone="violet">{user.role === 'both' ? 'Prêteur et emprunteur' : ROLE[user.role]}</Badge>
        </div>
      </PageHeader>

      <div className={p.page}>
        {user.deletionRequestedAt && (
          <div className={cx(p.notice, p.noticeCoral)}>
            <Icon name="alert" size={18} />
            <p>
              Suppression demandée {formatRelative(user.deletionRequestedAt)}. La loi laisse un mois pour y répondre, donc jusqu’au{' '}
              {formatDate(new Date(new Date(user.deletionRequestedAt).setMonth(new Date(user.deletionRequestedAt).getMonth() + 1)).toISOString())}.
            </p>
          </div>
        )}

        <Figures
          items={[
            { label: 'A prêté', value: formatMoney(stats.lent) },
            { label: 'A emprunté', value: formatMoney(stats.borrowed) },
            { label: 'Prêts en cours', value: stats.inProgress },
            { label: 'En retard', value: stats.late, alert: stats.late > 0, detail: stats.late ? 'Comme emprunteur' : undefined },
          ]}
        />

        <div className={p.columns}>
          <div className={p.stack}>
            <Card title="Prêts" flush>
              <DataTable
                columns={[
                  { key: 'loan', label: 'Prêt', cell: (l) => <Two top={<Link to={`/prets/${l.id}`}>{l.purpose}</Link>} sub={`${l.reference}, ${formatDate(l.createdAt)}`} /> },
                  { key: 'with', label: 'Avec', cell: (l) => (l.lenderId === user.id ? <Two top={l.borrowerName} sub="lui emprunte" /> : <Two top={l.lenderName} sub="lui prête" />) },
                  { key: 'amount', label: 'Montant', right: true, cell: (l) => <span className={`${t.strong} num`}>{formatMoney(l.amount.amount)}</span> },
                  { key: 'status', label: 'Statut', cell: (l) => <Badge tone={LOAN_STATUS[l.status].tone}>{LOAN_STATUS[l.status].label}</Badge> },
                ]}
                data={{ items: loans, total: loans.length, page: 1, pageSize: loans.length || 1 }}
                loading={false}
                error={null}
                reload={reload}
                rowTo={(l) => `/prets/${l.id}`}
                unit="prêts"
                empty={<p className={p.none}>Aucun prêt pour le moment.</p>}
              />
            </Card>
          </div>

          <div className={p.stack}>
            <Card title="Coordonnées">
              <dl className={p.fields}>
                <Field label="E-mail" icon="mail" wide>
                  {user.email}
                </Field>
                <Field label="Téléphone" icon="phone">
                  {user.phoneNumber ?? 'Non renseigné'}
                </Field>
                <Field label="Ville" icon="pin">
                  {user.city ?? 'Non renseignée'}
                </Field>
                <Field label="Inscription" icon="calendar">
                  {formatDate(user.createdAt)}
                </Field>
                <Field label="Dernière visite" icon="clock">
                  {formatRelative(user.lastActiveAt)}
                </Field>
              </dl>
            </Card>

            <Card title="Demandes au support" flush>
              {tickets.length === 0 ? (
                <p className={p.none}>Aucune demande.</p>
              ) : (
                <ul className={p.lines}>
                  {tickets.map((x) => (
                    <li key={x.id}>
                      <Link to={`/support/${x.id}`} className={p.line}>
                        <span className={p.lineText}>
                          <strong>{x.subject}</strong>
                          <small>
                            {x.reference}, {formatRelative(x.createdAt)}
                          </small>
                        </span>
                        <Badge tone={TICKET_STATUS[x.status].tone}>{TICKET_STATUS[x.status].label}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      </div>

      {dialog === 'suspend' && (
        <Dialog title={suspended ? `Réactiver le compte de ${user.firstName} ?` : `Suspendre le compte de ${user.firstName} ?`} onClose={() => setDialog(null)}>
          <DialogText>
            {suspended
              ? 'La personne pourra de nouveau se connecter et proposer des prêts.'
              : 'La personne ne pourra plus se connecter ni proposer de prêt. Ses prêts en cours restent visibles par ses proches. Tu peux réactiver le compte à tout moment.'}
          </DialogText>
          <DialogActions>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              Annuler
            </Button>
            <Button variant={suspended ? 'success' : 'danger'} busy={busy} onClick={toggle}>
              {suspended ? 'Réactiver le compte' : 'Suspendre le compte'}
            </Button>
          </DialogActions>
        </Dialog>
      )}
      {dialog === 'delete' && (
        <Dialog title={`Supprimer le compte de ${user.firstName} ?`} onClose={() => setDialog(null)}>
          <DialogText>
            <p>Le nom, les coordonnées et les demandes au support sont effacés pour toujours. Les prêts restent visibles par l’autre personne, sans son nom.</p>
            {affected.length > 0 && (
              <p style={{ marginTop: 12 }}>
                <strong>
                  {affected.length > 1 ? `${affected.length} proches ont` : `${affected[0]} a`} encore un prêt ouvert avec {user.firstName}
                </strong>
                {affected.length > 1 && ` : ${affected.join(', ')}`}. {affected.length > 1 ? 'Préviens-les' : 'Préviens cette personne'} avant de continuer.
              </p>
            )}
          </DialogText>
          <DialogActions>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              Garder le compte
            </Button>
            <Button variant="danger" icon="trash" busy={busy} onClick={remove}>
              Supprimer pour toujours
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
