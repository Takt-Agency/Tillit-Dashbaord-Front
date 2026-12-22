import { Link } from 'react-router-dom';
import p from './pages.module.css';
import t from '@/components/ui/table.module.css';
import DataTable, { Two, type Column } from '@/components/ui/DataTable';
import { Badge, Button, Card, EmptyState, Figures, PageHeader, SearchField, Select, Tabs } from '@/components/ui/Kit';
import { useCan } from '@/lib/auth';
import { formatDay, formatNumber, formatRelative } from '@/lib/format';
import { CHANGE_KIND, CHANGE_STATUS } from '@/lib/labels';
import { useAction } from '@/lib/toast';
import { wholePercent } from '@/lib/trend';
import { useAsync, useTitle } from '@/lib/useAsync';
import { pickParam, useList } from '@/lib/useList';
import { listChanges, remind, type ChangeRow } from '@/services/api';

export default function Changes() {
  useTitle('Réaménagements');
  const can = useCan();
  const { busy, run } = useAction();
  const l = useList();
  const status = pickParam(l.params, 'statut', ['pending', 'accepted', 'declined'] as const, 'pending');
  const kind = pickParam(l.params, 'type', ['all', 'reschedule', 'early'] as const, 'all');
  const { data, loading, error, reload } = useAsync(() => listChanges({ ...l.list, status, kind }), [l.list, status, kind]);

  const columns: Column<ChangeRow>[] = [
    { key: 'reference', label: 'Demande', sortable: true, cell: (c) => <Two top={<Link to={`/prets/${c.loanId}`}>{c.borrowerName}</Link>} sub={`${c.reference}, prêteur : ${c.lenderName}`} /> },
    { key: 'kind', label: 'Type', cell: (c) => <Two top={CHANGE_KIND[c.kind]} sub={<span title={c.reason}>{c.reason}</span>} /> },
    {
      key: 'proposedDate',
      label: 'Date demandée',
      sortable: true,
      cell: (c) => <Two top={formatDay(c.proposedDate)} sub={`au lieu du ${formatDay(c.currentDate)}`} />,
    },
    { key: 'createdAt', label: 'Demandée', sortable: true, cell: (c) => formatRelative(c.createdAt) },
    { key: 'status', label: 'Réponse', cell: (c) => <Badge tone={CHANGE_STATUS[c.status].tone}>{CHANGE_STATUS[c.status].label}</Badge> },
    ...(can('act') && status === 'pending'
      ? [{
          key: 'actions',
          label: '',
          right: true,
          cell: (c: ChangeRow) => (
            <Button size="sm" icon="bell" disabled={busy} onClick={() => run(() => remind(c.loanId, 'lender', 'change'), (name) => `Rappel envoyé à ${name}`)}>
              Rappeler
            </Button>
          ),
        }]
      : []),
  ];

  const s = data?.summary;
  return (
    <>
      <PageHeader title="Réaménagements" lead="Une nouvelle date ou un remboursement anticipé. C’est toujours le prêteur qui accepte ou refuse, jamais l’équipe." />
      <div className={p.page}>
        {data && s && (
          <Figures
            items={[
              { label: 'En attente du prêteur', value: formatNumber(data.counts.pending) },
              { label: 'Demandes acceptées', value: wholePercent(s.acceptedRate), detail: `${data.counts.accepted} sur ${data.counts.accepted + data.counts.declined} réponses` },
              { label: 'Temps de réponse', value: `${Math.round(s.averageHours)} h`, detail: 'En moyenne' },
              { label: 'Remboursements anticipés', value: formatNumber(s.early), detail: 'Demandés depuis le début' },
            ]}
          />
        )}
        <div>
          <div className={t.toolbar}>
            <Tabs
              label="Réponse"
              value={status}
              onChange={(v) => l.update({ statut: v })}
              options={[
                { value: 'pending', label: 'En attente', count: data?.counts.pending },
                { value: 'accepted', label: 'Acceptées', count: data?.counts.accepted },
                { value: 'declined', label: 'Refusées', count: data?.counts.declined },
              ]}
            />
            <SearchField label="Rechercher" placeholder="Nom, référence ou raison" value={l.q} onChange={(v) => l.update({ q: v })} />
            <Select
              label="Type"
              value={kind}
              onChange={(v) => l.update({ type: v })}
              options={[
                { value: 'all', label: 'Tous les types' },
                { value: 'reschedule', label: 'Nouvelle date' },
                { value: 'early', label: 'Remboursement anticipé' },
              ]}
            />
          </div>
          <Card flush>
            <DataTable
              columns={columns}
              data={data}
              loading={loading}
              error={error}
              reload={reload}
              rowTo={(c) => `/prets/${c.loanId}`}
              unit="demandes"
              sort={l.sort}
              dir={l.dir}
              onSort={l.onSort}
              onPage={l.onPage}
              empty={<EmptyState mascot="reamenagee" title="Aucune demande ici" text="Les prêts suivent leurs dates prévues." />}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
