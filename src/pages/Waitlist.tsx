import { useState } from 'react';
import p from './pages.module.css';
import t from '@/components/ui/table.module.css';
import BarChart from '@/components/charts/BarChart';
import DataTable, { Two, type Column } from '@/components/ui/DataTable';
import Dialog, { DialogActions, DialogText } from '@/components/ui/Dialog';
import Icon from '@/components/ui/Icon';
import { Badge, Button, Card, EmptyState, Figures, IconButton, PageHeader, SearchField, SkeletonRows, Tabs } from '@/components/ui/Kit';
import { useCan } from '@/lib/auth';
import { csvDate, downloadCsv } from '@/lib/download';
import { formatDate, formatDay, formatNumber, formatRelative } from '@/lib/format';
import { useAction } from '@/lib/toast';
import { trendOf, wholePercent } from '@/lib/trend';
import { useAsync, useTitle } from '@/lib/useAsync';
import { pickParam, useList } from '@/lib/useList';
import { deleteSignup, exportWaitlist, inviteWaitlist, listWaitlist, WAITLIST_LIVE } from '@/services/api';
import type { WaitlistEntry } from '@/types';

export default function Waitlist() {
  useTitle('Liste d’attente');
  const can = useCan();
  const { busy, run } = useAction();
  const l = useList();
  // the real list does not know who was invited yet
  const invited = WAITLIST_LIVE ? 'all' : pickParam(l.params, 'invitation', ['all', 'no', 'yes'] as const, 'all');
  const { data, loading, error, reload } = useAsync(() => listWaitlist({ ...l.list, invited }), [l.list, invited]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [removing, setRemoving] = useState<WaitlistEntry | null>(null);
  const canInvite = can('act') && !WAITLIST_LIVE;

  const pageIds = data?.items.filter((e) => !e.invitedAt).map((e) => e.id) ?? [];
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const toggle = (ids: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) (on ? next.add(id) : next.delete(id));
      return next;
    });

  const invite = async () => {
    if (await run(() => inviteWaitlist([...selected]), (n) => `${n} ${n > 1 ? 'personnes marquées comme invitées' : 'personne marquée comme invitée'}`)) {
      setSelected(new Set());
      reload();
    }
  };
  const remove = async () => {
    if (removing && (await run(() => deleteSignup(removing.id), 'Inscription supprimée'))) {
      toggle([removing.id], false);
      setRemoving(null);
      reload();
    }
  };
  const download = () =>
    run(async () => {
      const rows = await exportWaitlist({ ...l.list, invited });
      downloadCsv('liste-attente', rows, [
        ['Prénom', (e) => e.firstName],
        ['E-mail', (e) => e.email],
        ['Source', (e) => e.source],
        ['Inscription', (e) => csvDate(e.createdAt)],
        ...(WAITLIST_LIVE ? [] : [['Invitation', (e: WaitlistEntry) => csvDate(e.invitedAt)] as [string, (e: WaitlistEntry) => string]]),
      ]);
      return rows.length;
    }, (n) => `${n} inscrits exportés`);

  const columns: Column<WaitlistEntry>[] = [
    {
      key: 'name',
      label: 'Inscrit',
      sortable: true,
      cell: (e) => (
        <span className={t.person}>
          {canInvite && <input type="checkbox" className={t.checkbox} checked={selected.has(e.id)} disabled={!!e.invitedAt} onChange={(ev) => toggle([e.id], ev.target.checked)} aria-label={`Sélectionner ${e.email}`} />}
          <Two top={e.firstName ?? e.email} sub={e.firstName ? e.email : undefined} />
        </span>
      ),
    },
    { key: 'source', label: 'Source', sortable: true, cell: (e) => e.source },
    { key: 'createdAt', label: 'Inscription', sortable: true, cell: (e) => <Two top={formatDate(e.createdAt)} sub={formatRelative(e.createdAt)} /> },
    ...(WAITLIST_LIVE
      ? []
      : [{ key: 'invitedAt', label: 'Invitation', sortable: true, cell: (e: WaitlistEntry) => (e.invitedAt ? <Badge tone="green">Invité le {formatDay(e.invitedAt)}</Badge> : <span className={t.muted}>Pas encore</span>) }]),
    ...(can('manage') ? [{ key: 'actions', label: '', right: true, cell: (e: WaitlistEntry) => <IconButton icon="trash" label={`Supprimer ${e.email}`} onClick={() => setRemoving(e)} /> }] : []),
  ];

  const stats = data?.stats;
  return (
    <>
      <PageHeader
        title="Liste d’attente"
        lead="Les personnes inscrites sur tillitapp.fr pour être prévenues du lancement."
        actions={
          can('export') && (
            <Button icon="download" busy={busy} onClick={download}>
              Exporter
            </Button>
          )
        }
      />
      <div className={p.page}>
        {!WAITLIST_LIVE && (
          <div className={p.notice}>
            <Icon name="alert" size={18} />
            <p>Ces inscrits sont inventés. Pour voir les vrais, renseigne l’accès au site dans le fichier .env.local (voir le README).</p>
          </div>
        )}
        {stats && (
          <Figures
            columns={WAITLIST_LIVE ? 2 : 3}
            items={[
              { label: 'Inscrits', value: formatNumber(stats.total) },
              { label: 'Cette semaine', value: formatNumber(stats.thisWeek), trend: trendOf(stats.thisWeek, stats.lastWeek), detail: 'Sur 7 jours, comparés aux 7 précédents' },
              ...(WAITLIST_LIVE ? [] : [{ label: 'Déjà invités', value: formatNumber(stats.invited), detail: `${wholePercent(stats.total ? stats.invited / stats.total : 0)} de la liste` }]),
            ]}
          />
        )}
        {!error && (
          <Card title="Inscriptions par semaine" hint="Sur les 12 dernières semaines">
            {stats ? (
              <BarChart
                caption="Inscriptions à la liste d’attente par semaine"
                height={170}
                data={stats.weeks.map((w) => ({ key: w.start, label: formatDay(w.start), value: w.count, detail: `Semaine du ${formatDay(w.start)}` }))}
                format={formatNumber}
              />
            ) : (
              <SkeletonRows rows={5} />
            )}
          </Card>
        )}
        <div>
          <div className={t.toolbar}>
            {!WAITLIST_LIVE && (
              <Tabs
                label="Invitation"
                value={invited}
                onChange={(v) => l.update({ invitation: v })}
                options={[
                  { value: 'all', label: 'Tous' },
                  { value: 'no', label: 'À inviter' },
                  { value: 'yes', label: 'Invités' },
                ]}
              />
            )}
            <SearchField label="Rechercher" placeholder="Prénom ou e-mail" value={l.q} onChange={(v) => l.update({ q: v })} />
            {canInvite && (
              <div className={t.toolbarEnd}>
                {pageIds.length > 0 && (
                  <Button variant="ghost" onClick={() => toggle(pageIds, !allOnPage)}>
                    {allOnPage ? 'Désélectionner la page' : 'Sélectionner la page'}
                  </Button>
                )}
                <Button variant="primary" icon="send" disabled={!selected.size} busy={busy} onClick={invite}>
                  {selected.size ? `Marquer ${selected.size} ${selected.size > 1 ? 'invités' : 'invité'}` : 'Marquer comme invités'}
                </Button>
              </div>
            )}
          </div>
          <Card flush>
            <DataTable
              columns={columns}
              data={data}
              loading={loading}
              error={error}
              reload={reload}
              unit="inscrits"
              sort={l.sort}
              dir={l.dir}
              onSort={l.onSort}
              onPage={l.onPage}
              empty={<EmptyState mascot="en-attente" title="Personne ici" text="Aucune inscription ne correspond à ces filtres." />}
            />
          </Card>
        </div>
      </div>
      {removing && (
        <Dialog title="Supprimer cette inscription ?" onClose={() => setRemoving(null)}>
          <DialogText>
            {removing.email} sera retiré pour toujours{WAITLIST_LIVE ? ' de la vraie liste du site' : ''} et ne sera pas prévenu du lancement.
          </DialogText>
          <DialogActions>
            <Button variant="ghost" onClick={() => setRemoving(null)}>
              Annuler
            </Button>
            <Button variant="danger" icon="trash" busy={busy} onClick={remove}>
              Supprimer
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
