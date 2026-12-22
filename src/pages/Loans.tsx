import { Link } from 'react-router-dom';
import p from './pages.module.css';
import t from '@/components/ui/table.module.css';
import DataTable, { Two, type Column } from '@/components/ui/DataTable';
import { Badge, Button, Card, EmptyState, Figures, PageHeader, Progress, SearchField, Select } from '@/components/ui/Kit';
import { useCan } from '@/lib/auth';
import { csvDate, downloadCsv } from '@/lib/download';
import { formatDate, formatMoney, formatNumber, formatRelative } from '@/lib/format';
import { LOAN_STATUS } from '@/lib/labels';
import { useAction } from '@/lib/toast';
import { useAsync, useTitle } from '@/lib/useAsync';
import { pickParam, useList } from '@/lib/useList';
import { exportLoans, listLoans, type LoanRow } from '@/services/api';
import { LOAN_STATUSES, type LoanStatus } from '@/types';

const COLUMNS: Column<LoanRow>[] = [
  { key: 'reference', label: 'Prêt', sortable: true, cell: (l) => <Two top={<Link to={`/prets/${l.id}`}>{l.purpose}</Link>} sub={l.reference} /> },
  { key: 'people', label: 'Prêteur et emprunteur', sortable: true, cell: (l) => <Two top={l.lenderName} sub={`prête à ${l.borrowerName}`} /> },
  { key: 'amount', label: 'Montant', sortable: true, right: true, cell: (l) => <span className={`${t.strong} num`}>{formatMoney(l.amount.amount)}</span> },
  {
    key: 'paid',
    label: 'Remboursé',
    sortable: true,
    cell: (l) =>
      l.repaymentCount ? (
        <div className={t.progressCell}>
          <Progress value={l.paid} max={l.amount.amount} tone={l.status === 'late' ? 'coral' : l.status === 'completed' ? 'green' : 'violet'} />
          <span className="num">
            {l.paidCount} sur {l.repaymentCount} · {formatMoney(l.paid)}
          </span>
        </div>
      ) : (
        <span className={t.dash}>—</span>
      ),
  },
  { key: 'nextDue', label: 'Prochaine échéance', sortable: true, cell: (l) => (l.nextDue ? <Two top={formatDate(l.nextDue)} sub={formatRelative(l.nextDue)} /> : <span className={t.dash}>—</span>) },
  {
    key: 'status',
    label: 'Statut',
    sortable: true,
    cell: (l) => (
      <Badge tone={LOAN_STATUS[l.status].tone} title={LOAN_STATUS[l.status].hint}>
        {LOAN_STATUS[l.status].label}
      </Badge>
    ),
  },
];

export default function Loans() {
  useTitle('Prêts');
  const can = useCan();
  const { busy, run } = useAction();
  const l = useList();
  const status = pickParam<LoanStatus | 'all'>(l.params, 'statut', ['all', ...LOAN_STATUSES], 'all');
  const { data, loading, error, reload } = useAsync(() => listLoans({ ...l.list, status }), [l.list, status]);
  const all = data ? Object.values(data.counts).reduce((a, b) => a + b, 0) : 0;

  const download = () =>
    run(async () => {
      const rows = await exportLoans({ ...l.list, status });
      downloadCsv('prets', rows, [
        ['Référence', (r) => r.reference],
        ['Objet', (r) => r.purpose],
        ['Prêteur', (r) => r.lenderName],
        ['Emprunteur', (r) => r.borrowerName],
        ['Montant (€)', (r) => r.amount.amount],
        ['Remboursé (€)', (r) => r.paid],
        ['Statut', (r) => LOAN_STATUS[r.status].label],
        ['Proposé le', (r) => csvDate(r.createdAt)],
        ['Prochaine échéance', (r) => csvDate(r.nextDue)],
      ]);
      return rows.length;
    }, (n) => `${n} prêts exportés`);

  return (
    <>
      <PageHeader
        title="Prêts"
        lead="Les accords passés entre proches, du premier message au dernier remboursement."
        actions={
          can('export') && (
            <Button icon="download" busy={busy} onClick={download}>
              Exporter
            </Button>
          )
        }
      />
      <div className={p.page}>
        {data && (
          <Figures
            items={[
              { label: 'Prêts en cours', value: formatNumber(data.summary.inProgress), detail: `${formatMoney(data.summary.amount)} prêtés` },
              { label: 'Reste à rembourser', value: formatMoney(data.summary.remaining), detail: 'Sur les prêts en cours' },
              { label: 'En retard', value: formatNumber(data.summary.late), alert: data.summary.late > 0, detail: 'Une échéance est dépassée' },
              { label: 'Montant moyen', value: formatMoney(data.summary.average), detail: 'Tous les prêts' },
            ]}
          />
        )}
        <div>
          <div className={t.toolbar}>
            <SearchField label="Rechercher un prêt" placeholder="Référence, nom ou objet" value={l.q} onChange={(v) => l.update({ q: v })} />
            <Select
              label="Statut"
              value={status}
              onChange={(v) => l.update({ statut: v })}
              options={[{ value: 'all', label: data ? `Tous les statuts (${all})` : 'Tous les statuts' }, ...LOAN_STATUSES.map((st) => ({ value: st, label: data ? `${LOAN_STATUS[st].label} (${data.counts[st]})` : LOAN_STATUS[st].label }))]}
            />
          </div>
          <Card flush>
            <DataTable
              columns={COLUMNS}
              data={data}
              loading={loading}
              error={error}
              reload={reload}
              rowTo={(r) => `/prets/${r.id}`}
              unit="prêts"
              sort={l.sort}
              dir={l.dir}
              onSort={l.onSort}
              onPage={l.onPage}
              empty={<EmptyState title="Aucun prêt ne correspond" text={l.q ? `Rien pour « ${l.q} » avec ce statut.` : 'Aucun prêt n’a ce statut pour le moment.'} />}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
