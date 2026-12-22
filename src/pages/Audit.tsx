import { Link } from 'react-router-dom';
import t from '@/components/ui/table.module.css';
import DataTable, { type Column } from '@/components/ui/DataTable';
import { Badge, Button, Card, EmptyState, PageHeader, SearchField, Select } from '@/components/ui/Kit';
import { useCan } from '@/lib/auth';
import { downloadCsv } from '@/lib/download';
import { formatDateTime } from '@/lib/format';
import { AUDIT_AREA } from '@/lib/labels';
import { useAction } from '@/lib/toast';
import { useAsync, useTitle } from '@/lib/useAsync';
import { pickParam, useList } from '@/lib/useList';
import { exportAudit, listAudit } from '@/services/api';
import type { AuditArea, AuditEntry } from '@/types';

const AREAS = Object.keys(AUDIT_AREA) as AuditArea[];
const COLUMNS: Column<AuditEntry>[] = [
  { key: 'actor', label: 'Qui', sortable: true, cell: (a) => <strong>{a.actor}</strong> },
  { key: 'action', label: 'Action', sortable: true, cell: (a) => a.action },
  { key: 'target', label: 'Sur', cell: (a) => (a.to ? <Link to={a.to} style={{ fontWeight: 700, color: 'var(--color-violet-deep)' }}>{a.target}</Link> : a.target) },
  { key: 'area', label: 'Module', cell: (a) => <Badge tone="neutral">{AUDIT_AREA[a.area]}</Badge> },
  { key: 'at', label: 'Date', sortable: true, cell: (a) => <time dateTime={a.at}>{formatDateTime(a.at)}</time> },
];

export default function Audit() {
  useTitle('Journal');
  const can = useCan();
  const { busy, run } = useAction();
  const l = useList();
  const area = pickParam<AuditArea | 'all'>(l.params, 'module', ['all', ...AREAS], 'all');
  const actor = l.params.get('qui') ?? 'all';
  const { data, loading, error, reload } = useAsync(() => listAudit({ ...l.list, area, actor }), [l.list, area, actor]);

  const download = async () => {
    const ok = await run(async () => {
      const rows = await exportAudit({ ...l.list, area, actor });
      downloadCsv('journal', rows, [
        ['Date', (a) => new Date(a.at).toLocaleString('sv-SE')],
        ['Qui', (a) => a.actor],
        ['Action', (a) => a.action],
        ['Sur', (a) => a.target],
        ['Module', (a) => AUDIT_AREA[a.area]],
      ]);
      return rows.length;
    }, (n) => `${n} actions exportées`);
    if (ok) reload();
  };

  return (
    <>
      <PageHeader
        title="Journal"
        lead="Ce que l’équipe a fait dans le dashboard, et quand. Personne ne peut le modifier."
        actions={
          can('manage') && (
            <Button icon="download" busy={busy} onClick={download}>
              Exporter
            </Button>
          )
        }
      />
      <div className={t.toolbar}>
        <SearchField label="Rechercher" placeholder="Action, personne ou référence" value={l.q} onChange={(v) => l.update({ q: v })} />
        <Select label="Module" value={area} onChange={(v) => l.update({ module: v })} options={[{ value: 'all', label: 'Tous les modules' }, ...AREAS.map((a) => ({ value: a, label: AUDIT_AREA[a] }))]} />
        <Select label="Personne" value={actor} onChange={(v) => l.update({ qui: v })} options={[{ value: 'all', label: 'Toute l’équipe' }, ...(data?.actors ?? []).map((a) => ({ value: a, label: a }))]} />
      </div>
      <Card flush>
        <DataTable columns={COLUMNS} data={data} loading={loading} error={error} reload={reload} unit="actions" sort={l.sort} dir={l.dir} onSort={l.onSort} onPage={l.onPage} empty={<EmptyState title="Aucune action ne correspond" />} />
      </Card>
    </>
  );
}
