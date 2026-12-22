import { Link } from 'react-router-dom';
import p from './pages.module.css';
import t from '@/components/ui/table.module.css';
import DataTable, { Two, type Column } from '@/components/ui/DataTable';
import { Badge, Button, Card, EmptyState, Figures, PageHeader, SearchField, Tabs } from '@/components/ui/Kit';
import { useCan } from '@/lib/auth';
import { csvDate, downloadCsv } from '@/lib/download';
import { formatDate, formatMoney, formatRelative } from '@/lib/format';
import { REPAYMENT_STATUS } from '@/lib/labels';
import { useAction } from '@/lib/toast';
import { useAsync, useTitle } from '@/lib/useAsync';
import { pickParam, useList } from '@/lib/useList';
import { exportRepayments, listRepayments, listTransfers, remind, REPAYMENT_TABS, type LoanRow, type RepaymentRow } from '@/services/api';
import type { RepaymentStatus } from '@/types';

type View = RepaymentStatus | 'transfers';
const VIEWS: readonly View[] = [...REPAYMENT_TABS, 'transfers'];

const HINT: Record<View, string> = {
  late: 'La date est passée et rien n’a été déclaré. Un rappel suffit souvent.',
  declared: 'L’emprunteur dit avoir remboursé. Le prêteur doit confirmer qu’il a reçu l’argent.',
  refused: 'Le prêteur dit ne pas avoir reçu l’argent. tillit ne tranche pas : on aide les deux à se parler.',
  scheduled: 'Les prochaines échéances des prêts en cours.',
  paid: 'Déclarés par l’emprunteur et confirmés par le prêteur.',
  transfers: 'Le prêt est accepté. Le prêteur envoie l’argent, puis l’emprunteur confirme : le prêt devient actif.',
};

export default function Repayments() {
  useTitle('Remboursements');
  const can = useCan();
  const { busy, run } = useAction();
  const l = useList();
  const view = pickParam<View>(l.params, 'statut', VIEWS, 'late');
  const status = view === 'transfers' ? 'late' : view;
  const { data, loading, error, reload } = useAsync(() => listRepayments({ ...l.list, status }), [l.list, status]);
  const transfers = useAsync(listTransfers, []);

  const sendReminder = (loanId: string, who: 'borrower' | 'lender', template: string) => run(() => remind(loanId, who, template), (name) => `Rappel envoyé à ${name}`);

  const columns: Column<RepaymentRow>[] = [
    { key: 'borrower', label: 'Emprunteur', sortable: true, cell: (r) => <Two top={<Link to={`/prets/${r.loanId}`}>{r.borrowerName}</Link>} sub={`rembourse ${r.lenderName}`} /> },
    { key: 'reference', label: 'Prêt', sortable: true, cell: (r) => <Two top={r.reference} sub={`Échéance ${r.rank} sur ${r.count}`} /> },
    { key: 'amount', label: 'Montant', sortable: true, right: true, cell: (r) => <span className={`${t.strong} num`}>{formatMoney(r.amount.amount)}</span> },
    { key: 'dueDate', label: 'Date prévue', sortable: true, cell: (r) => <Two top={formatDate(r.dueDate)} sub={formatRelative(r.dueDate)} /> },
    ...(view === 'declared' || view === 'refused'
      ? [{ key: 'declaredAt', label: 'Déclaré', sortable: true, cell: (r: RepaymentRow) => <Two top={formatDate(r.declaredAt)} sub={formatRelative(r.declaredAt)} /> }]
      : []),
    ...(view === 'paid' ? [{ key: 'paidAt', label: 'Confirmé', sortable: true, cell: (r: RepaymentRow) => formatDate(r.paidAt) }] : []),
    { key: 'status', label: 'Statut', cell: (r) => <Badge tone={REPAYMENT_STATUS[r.status].tone}>{REPAYMENT_STATUS[r.status].label}</Badge> },
    ...(can('act') && (view === 'late' || view === 'declared')
      ? [{
          key: 'actions',
          label: '',
          right: true,
          cell: (r: RepaymentRow) => (
            <Button size="sm" icon="bell" disabled={busy} onClick={() => sendReminder(r.loanId, view === 'late' ? 'borrower' : 'lender', view === 'late' ? 'j4' : 'declared')}>
              Rappeler
            </Button>
          ),
        }]
      : []),
  ];

  const transferColumns: Column<LoanRow>[] = [
    { key: 'lender', label: 'Prêteur', cell: (r) => <Two top={<Link to={`/prets/${r.id}`}>{r.lenderName}</Link>} sub={`prête à ${r.borrowerName}`} /> },
    { key: 'reference', label: 'Prêt', cell: (r) => <Two top={r.reference} sub={r.purpose} /> },
    { key: 'amount', label: 'Montant', right: true, cell: (r) => <span className={`${t.strong} num`}>{formatMoney(r.amount.amount)}</span> },
    { key: 'accepted', label: 'Accepté', cell: (r) => <Two top={formatDate(r.acceptedAt)} sub={formatRelative(r.acceptedAt)} /> },
    { key: 'step', label: 'Étape', cell: (r) => (r.sentAt ? <Badge tone="amber">Réception à confirmer</Badge> : <Badge tone="violet">Argent à envoyer</Badge>) },
  ];

  const download = () =>
    run(async () => {
      const rows = await exportRepayments({ ...l.list, status });
      downloadCsv('remboursements', rows, [
        ['Prêt', (r) => r.reference],
        ['Échéance', (r) => r.rank],
        ['Emprunteur', (r) => r.borrowerName],
        ['Prêteur', (r) => r.lenderName],
        ['Montant (€)', (r) => r.amount.amount],
        ['Date prévue', (r) => csvDate(r.dueDate)],
        ['Déclaré le', (r) => csvDate(r.declaredAt)],
        ['Confirmé le', (r) => csvDate(r.paidAt)],
        ['Statut', (r) => REPAYMENT_STATUS[r.status].label],
      ]);
      return rows.length;
    }, (n) => `${n} remboursements exportés`);

  const s = data?.summary;
  return (
    <>
      <PageHeader
        title="Remboursements"
        lead="Ce que l’un déclare et ce que l’autre confirme. L’argent circule directement entre les proches."
        actions={
          can('export') && view !== 'transfers' && (
            <Button icon="download" busy={busy} onClick={download}>
              Exporter
            </Button>
          )
        }
      />
      <div className={p.page}>
        {s && (
          <Figures
            items={[
              { label: 'Confirmés en 30 jours', value: formatMoney(s.paid.amount), detail: `${s.paid.count} remboursements` },
              { label: 'À confirmer', value: formatMoney(s.declared.amount), detail: `${s.declared.count} déclarés` },
              { label: 'En retard ou non reçus', value: formatMoney(s.late.amount), alert: s.late.count > 0, detail: `${s.late.count} échéances` },
              { label: 'Prévus sous 7 jours', value: formatMoney(s.soon.amount), detail: `${s.soon.count} échéances` },
            ]}
          />
        )}
        <div>
          <div className={t.toolbar}>
            <Tabs
              label="Statut"
              value={view}
              onChange={(v) => l.update({ statut: v, tri: null, ordre: null })}
              options={[...REPAYMENT_TABS.map((v) => ({ value: v as View, label: REPAYMENT_STATUS[v].label, count: data?.counts[v] })), { value: 'transfers' as View, label: 'Versements de départ', count: transfers.data?.length }]}
            />
            {view !== 'transfers' && <SearchField label="Rechercher" placeholder="Nom ou référence" value={l.q} onChange={(v) => l.update({ q: v })} />}
          </div>
          <Card hint={HINT[view]} flush>
            {view === 'transfers' ? (
              <DataTable
                columns={transferColumns}
                data={transfers.data && { items: transfers.data, total: transfers.data.length, page: 1, pageSize: transfers.data.length || 1 }}
                loading={transfers.loading}
                error={transfers.error}
                reload={transfers.reload}
                rowTo={(r) => `/prets/${r.id}`}
                unit="versements"
                empty={<EmptyState mascot="confiante" title="Aucun versement en attente" text="Tous les prêts acceptés sont actifs." />}
              />
            ) : (
              <DataTable
                columns={columns}
                data={data}
                loading={loading}
                error={error}
                reload={reload}
                rowTo={(r) => `/prets/${r.loanId}`}
                unit="remboursements"
                sort={l.sort}
                dir={l.dir}
                onSort={l.onSort}
                onPage={l.onPage}
                empty={<EmptyState mascot="confiante" title={l.q ? 'Aucun remboursement ne correspond' : 'Rien ici pour le moment'} text={l.q ? `Rien pour « ${l.q} » dans cet onglet.` : undefined} />}
              />
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
