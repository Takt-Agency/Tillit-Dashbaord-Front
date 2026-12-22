import { useState } from 'react';
import { Link } from 'react-router-dom';
import p from './pages.module.css';
import t from '@/components/ui/table.module.css';
import DataTable, { Two, type Column } from '@/components/ui/DataTable';
import Dialog, { DialogActions } from '@/components/ui/Dialog';
import { Badge, Button, Card, EmptyState, ErrorState, Figures, IconButton, Input, PageHeader, SearchField, Select, SkeletonRows, Switch, Tabs } from '@/components/ui/Kit';
import { useCan } from '@/lib/auth';
import { formatDateTime, formatNumber } from '@/lib/format';
import { CHANNEL, SENT_STATUS } from '@/lib/labels';
import { useAction } from '@/lib/toast';
import { wholePercent } from '@/lib/trend';
import { useAsync, useTitle } from '@/lib/useAsync';
import { pickParam, useList } from '@/lib/useList';
import { listSent, listTemplates, saveTemplate, type SentRow } from '@/services/api';
import type { MessageTemplate } from '@/types';

/** the words between braces, filled in by the app when the message leaves */
const SAMPLE: Record<string, string> = { prenom: 'Léonie', montant: '150 €', date: '5 janvier' };
const preview = (text: string) => text.replace(/\{(\w+)\}/g, (all, k: string) => SAMPLE[k] ?? all);

function EditTemplate({ template, onClose, onSaved }: { template: MessageTemplate; onClose: () => void; onSaved: () => void }) {
  const { busy, run } = useAction();
  const [title, setTitle] = useState(template.title);
  const [body, setBody] = useState(template.body);
  const save = async () => {
    if (await run(() => saveTemplate(template.id, { title: title.trim(), body: body.trim() }), 'Message enregistré')) {
      onSaved();
      onClose();
    }
  };
  return (
    <Dialog title={template.name} onClose={onClose}>
      <Input label="Titre">
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </Input>
      <Input label="Texte" hint="{prenom}, {montant} et {date} sont remplacés à l’envoi.">
        <textarea value={body} onChange={(e) => setBody(e.target.value)} />
      </Input>
      <div className={p.notice}>
        <p>
          <strong>{preview(title)}</strong>
          <br />
          {preview(body)}
        </p>
      </div>
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button variant="primary" busy={busy} disabled={!title.trim() || !body.trim()} onClick={save}>
          Enregistrer
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const SENT_COLUMNS: Column<SentRow>[] = [
  { key: 'template', label: 'Message', sortable: true, cell: (m) => <Two top={m.templateName} sub={CHANNEL[m.channel]} /> },
  { key: 'user', label: 'Destinataire', sortable: true, cell: (m) => <Link to={`/utilisateurs/${m.userId}`}>{m.userName}</Link> },
  { key: 'loan', label: 'Prêt', cell: (m) => (m.loanId ? <Link to={`/prets/${m.loanId}`}>{m.loanReference}</Link> : '—') },
  { key: 'sentAt', label: 'Envoi', sortable: true, cell: (m) => formatDateTime(m.sentAt) },
  { key: 'status', label: 'Résultat', cell: (m) => <Badge tone={SENT_STATUS[m.status].tone}>{SENT_STATUS[m.status].label}</Badge> },
];

export default function Messages() {
  useTitle('Relances');
  const can = useCan();
  const { run } = useAction();
  const l = useList();
  const tab = pickParam(l.params, 'onglet', ['messages', 'envois'] as const, 'messages');
  const status = pickParam(l.params, 'resultat', ['all', 'delivered', 'opened', 'failed'] as const, 'all');
  const templates = useAsync(listTemplates, []);
  const sent = useAsync(() => listSent({ ...l.list, status }), [l.list, status]);
  const [editing, setEditing] = useState<MessageTemplate | null>(null);
  const sum = templates.data?.summary;

  return (
    <>
      <PageHeader title="Relances" lead="Les messages que tillit envoie à la place des proches. C’est l’app qui rappelle, pas l’ami." />
      <div className={p.page}>
        {sum && (
          <Figures
            columns={3}
            items={[
              { label: 'Envoyés en 30 jours', value: formatNumber(sum.sent) },
              { label: 'Ouverts', value: wholePercent(sum.sent ? sum.opened / sum.sent : 0), detail: `${sum.opened} messages` },
              { label: 'Échecs d’envoi', value: formatNumber(sum.failed), detail: 'Adresse fausse ou notifications coupées' },
            ]}
          />
        )}
        <div>
          <div className={t.toolbar}>
            <Tabs
              label="Vue"
              value={tab}
              onChange={(v) => l.update({ onglet: v, tri: null, ordre: null })}
              options={[
                { value: 'messages', label: 'Messages automatiques' },
                { value: 'envois', label: 'Historique des envois' },
              ]}
            />
            {tab === 'envois' && (
              <>
                <SearchField label="Rechercher" placeholder="Nom, prêt ou message" value={l.q} onChange={(v) => l.update({ q: v })} />
                <Select
                  label="Résultat"
                  value={status}
                  onChange={(v) => l.update({ resultat: v })}
                  options={[
                    { value: 'all', label: 'Tous les résultats' },
                    { value: 'opened', label: 'Ouverts' },
                    { value: 'delivered', label: 'Reçus' },
                    { value: 'failed', label: 'Échecs' },
                  ]}
                />
              </>
            )}
          </div>
          <Card flush>
            {tab === 'envois' ? (
              <DataTable
                columns={SENT_COLUMNS}
                data={sent.data}
                loading={sent.loading}
                error={sent.error}
                reload={sent.reload}
                unit="envois"
                sort={l.sort}
                dir={l.dir}
                onSort={l.onSort}
                onPage={l.onPage}
                empty={<EmptyState mascot="relance-douce" title="Aucun envoi ne correspond" />}
              />
            ) : templates.error ? (
              <ErrorState onRetry={templates.reload} />
            ) : !templates.data ? (
              <SkeletonRows rows={9} />
            ) : (
              <ul className={p.lines}>
                {templates.data.items.map((m) => (
                  <li key={m.id} className={p.line}>
                    <Switch
                      checked={m.enabled}
                      disabled={!can('manage')}
                      label={`Envoyer « ${m.name} »`}
                      onChange={async (enabled) => {
                        if (await run(() => saveTemplate(m.id, { enabled }), enabled ? 'Message activé' : 'Message en pause')) templates.reload();
                      }}
                    />
                    <span className={p.lineText}>
                      <strong>{m.name}</strong>
                      <small>
                        {m.moment}, par {m.channel === 'push' ? 'notification' : 'e-mail'}
                      </small>
                      <span>{preview(m.title)}</span>
                    </span>
                    <span className={p.lineEnd}>
                      <Two top={`${m.sent} envois`} sub={m.sent ? `${wholePercent(m.opened / m.sent)} ouverts` : 'en 30 jours'} />
                    </span>
                    {can('manage') && <IconButton icon="edit" label={`Modifier « ${m.name} »`} onClick={() => setEditing(m)} />}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
      {editing && <EditTemplate template={editing} onClose={() => setEditing(null)} onSaved={templates.reload} />}
    </>
  );
}
