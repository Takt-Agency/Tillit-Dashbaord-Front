import { Link } from 'react-router-dom';
import t from '@/components/ui/table.module.css';
import DataTable, { Two, type Column } from '@/components/ui/DataTable';
import { Avatar, Badge, Button, Card, EmptyState, PageHeader, SearchField, Select, Tabs } from '@/components/ui/Kit';
import { useCan } from '@/lib/auth';
import { csvDate, downloadCsv } from '@/lib/download';
import { formatDate, formatRelative, fullName } from '@/lib/format';
import { ACCOUNT_STATUS, ROLE } from '@/lib/labels';
import { useAction } from '@/lib/toast';
import { useAsync, useTitle } from '@/lib/useAsync';
import { pickParam, useList } from '@/lib/useList';
import { exportUsers, listUsers, type UserRow } from '@/services/api';

const COLUMNS: Column<UserRow>[] = [
  {
    key: 'name',
    label: 'Nom',
    sortable: true,
    cell: (u) => (
      <span className={t.person}>
        <Avatar user={u} size={40} />
        <Two top={<Link to={`/utilisateurs/${u.id}`}>{fullName(u)}</Link>} sub={u.email} />
      </span>
    ),
  },
  { key: 'role', label: 'Usage', cell: (u) => <Two top={ROLE[u.role]} sub={u.city} /> },
  { key: 'loans', label: 'Prêts', sortable: true, cell: (u) => <Two top={u.loanCount} sub={u.inProgress ? `${u.inProgress} en cours` : undefined} /> },
  { key: 'lastActiveAt', label: 'Dernière visite', sortable: true, cell: (u) => formatRelative(u.lastActiveAt) },
  { key: 'createdAt', label: 'Inscription', sortable: true, cell: (u) => <Two top={formatDate(u.createdAt)} sub={u.joinedVia === 'invitation' ? 'invité par un proche' : 'venu seul'} /> },
  {
    key: 'status',
    label: 'Compte',
    sortable: true,
    cell: (u) => (u.deletionRequestedAt ? <Badge tone="amber">Suppression demandée</Badge> : <Badge tone={ACCOUNT_STATUS[u.status].tone}>{ACCOUNT_STATUS[u.status].label}</Badge>),
  },
];

export default function Users() {
  useTitle('Utilisateurs');
  const can = useCan();
  const { busy, run } = useAction();
  const l = useList();
  const role = pickParam(l.params, 'role', ['all', 'lender', 'borrower', 'both'] as const, 'all');
  const status = pickParam(l.params, 'compte', ['all', 'active', 'suspended', 'deletion'] as const, 'all');
  const { data, loading, error, reload } = useAsync(() => listUsers({ ...l.list, role, status }), [l.list, role, status]);

  const download = () =>
    run(async () => {
      const rows = await exportUsers({ ...l.list, role, status });
      downloadCsv('utilisateurs', rows, [
        ['Prénom', (u) => u.firstName],
        ['Nom', (u) => u.lastName],
        ['E-mail', (u) => u.email],
        ['Téléphone', (u) => u.phoneNumber],
        ['Ville', (u) => u.city],
        ['Usage', (u) => ROLE[u.role]],
        ['Prêts', (u) => u.loanCount],
        ['Inscription', (u) => csvDate(u.createdAt)],
        ['Compte', (u) => ACCOUNT_STATUS[u.status].label],
      ]);
      return rows.length;
    }, (n) => `${n} comptes exportés`);

  return (
    <>
      <PageHeader
        title="Utilisateurs"
        lead="Les personnes inscrites sur l’application."
        actions={
          can('export') && (
            <Button icon="download" busy={busy} onClick={download}>
              Exporter
            </Button>
          )
        }
      />
      <div className={t.toolbar}>
        <Tabs
          label="Compte"
          value={status}
          onChange={(v) => l.update({ compte: v })}
          options={[
            { value: 'all', label: 'Tous', count: data?.counts.all },
            { value: 'active', label: 'Actifs', count: data?.counts.active },
            { value: 'suspended', label: 'Suspendus', count: data?.counts.suspended },
            { value: 'deletion', label: 'À supprimer', count: data?.counts.deletion },
          ]}
        />
        <SearchField label="Rechercher" placeholder="Nom, e-mail, ville ou téléphone" value={l.q} onChange={(v) => l.update({ q: v })} />
        <Select
          label="Usage"
          value={role}
          onChange={(v) => l.update({ role: v })}
          options={[
            { value: 'all', label: 'Tous les usages' },
            { value: 'lender', label: 'Prêteurs' },
            { value: 'borrower', label: 'Emprunteurs' },
            { value: 'both', label: 'Les deux' },
          ]}
        />
      </div>
      <Card flush>
        <DataTable
          columns={COLUMNS}
          data={data}
          loading={loading}
          error={error}
          reload={reload}
          rowTo={(u) => `/utilisateurs/${u.id}`}
          unit="comptes"
          sort={l.sort}
          dir={l.dir}
          onSort={l.onSort}
          onPage={l.onPage}
          empty={status === 'deletion' && !l.q ? <EmptyState mascot="confiante" title="Aucune suppression demandée" /> : <EmptyState title="Personne ne correspond" text="Essaie un autre nom ou retire un filtre." />}
        />
      </Card>
    </>
  );
}
