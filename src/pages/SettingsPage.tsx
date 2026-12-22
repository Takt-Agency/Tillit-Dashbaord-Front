import { useState, type FormEvent } from 'react';
import p from './pages.module.css';
import t from '@/components/ui/table.module.css';
import Dialog, { DialogActions, DialogText } from '@/components/ui/Dialog';
import Icon from '@/components/ui/Icon';
import { Badge, Button, Card, ErrorState, FormError, IconButton, Input, PageHeader, Select, SkeletonRows, Switch, Tabs } from '@/components/ui/Kit';
import { useAuth, useCan } from '@/lib/auth';
import { formatDate } from '@/lib/format';
import { LEGAL_STATUS } from '@/lib/labels';
import { useAction } from '@/lib/toast';
import { useAsync, useTitle } from '@/lib/useAsync';
import { pickParam, useList } from '@/lib/useList';
import { deleteFaq, getSettings, joinTeam, resetDemo, saveFaq, saveRules, setLegalStatus } from '@/services/api';
import type { FaqEntry, LegalText, Settings } from '@/types';

/** the ceiling of the MVP: raising it is a decision for the project, not a setting */
const CEILING = 1500;

function Rules({ settings, manage, onSaved }: { settings: Settings; manage: boolean; onSaved: () => void }) {
  const { busy, run } = useAction();
  const [form, setForm] = useState({ min: String(settings.minAmount), max: String(settings.maxAmount), months: String(settings.maxMonths), email: settings.supportEmail });
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const [min, max, months] = [form.min, form.max, form.months].map(Number);
    const problem =
      ![min, max, months].every((n) => Number.isInteger(n) && n > 0) ? 'Les montants et la durée sont des nombres entiers, plus grands que zéro.'
      : max > CEILING ? 'Le montant maximum ne peut pas dépasser 1 500 €, la limite fixée par le cahier des charges.'
      : min >= max ? 'Le montant minimum doit être plus petit que le maximum.'
      : !/^\S+@\S+\.\S+$/.test(form.email) ? 'L’adresse du support ne semble pas complète.'
      : null;
    setError(problem);
    if (!problem && (await run(() => saveRules({ minAmount: min, maxAmount: max, maxMonths: months, supportEmail: form.email.trim() }), 'Règles enregistrées'))) onSaved();
  };

  return (
    <Card title="Règles de prêt" hint="Elles s’appliquent aux prochains prêts, pas à ceux déjà acceptés.">
      <form onSubmit={submit} style={{ display: 'grid', gap: 18, maxWidth: 640 }}>
        <fieldset disabled={!manage} style={{ display: 'grid', gap: 18, margin: 0, padding: 0, border: 'none', minWidth: 0 }}>
          <div className={p.fields}>
            <Input label="Montant minimum (€)">
              <input inputMode="numeric" value={form.min} onChange={set('min')} />
            </Input>
            <Input label="Montant maximum (€)" hint="1 500 € au plus">
              <input inputMode="numeric" value={form.max} onChange={set('max')} />
            </Input>
            <Input label="Durée maximum (mois)">
              <input inputMode="numeric" value={form.months} onChange={set('months')} />
            </Input>
            <Input label="Adresse du support">
              <input type="email" value={form.email} onChange={set('email')} />
            </Input>
          </div>
        </fieldset>
        <div className={p.notice}>
          <Icon name="shield" size={18} />
          <p>Les intérêts restent à 0 % et la devise est l’euro. Ces deux règles font partie du produit et ne se modifient pas ici.</p>
        </div>
        {error && <FormError>{error}</FormError>}
        {manage && (
          <div>
            <Button type="submit" variant="primary" busy={busy}>
              Enregistrer
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
}

function FaqForm({ entry, onClose, onSaved }: { entry: Partial<FaqEntry>; onClose: () => void; onSaved: () => void }) {
  const { busy, run } = useAction();
  const [question, setQuestion] = useState(entry.question ?? '');
  const [answer, setAnswer] = useState(entry.answer ?? '');
  return (
    <Dialog title={entry.id ? 'Modifier la question' : 'Ajouter une question'} onClose={onClose}>
      <Input label="Question">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} />
      </Input>
      <Input label="Réponse">
        <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={6} />
      </Input>
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button
          variant="primary"
          busy={busy}
          disabled={!question.trim() || !answer.trim()}
          onClick={async () => {
            if (await run(() => saveFaq({ id: entry.id, question: question.trim(), answer: answer.trim(), published: entry.published ?? false }), 'Question enregistrée')) {
              onSaved();
              onClose();
            }
          }}
        >
          Enregistrer
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function Faq({ entries, manage, onSaved }: { entries: FaqEntry[]; manage: boolean; onSaved: () => void }) {
  const { busy, run } = useAction();
  const [editing, setEditing] = useState<Partial<FaqEntry> | null>(null);
  const [removing, setRemoving] = useState<FaqEntry | null>(null);
  return (
    <Card
      title="Questions fréquentes"
      hint="Visibles dans l’application quand elles sont publiées."
      action={
        manage && (
          <Button size="sm" icon="plus" onClick={() => setEditing({})}>
            Ajouter
          </Button>
        )
      }
      flush
    >
      <ul className={p.lines}>
        {entries.map((f) => (
          <li key={f.id} className={p.line}>
            <Switch
              checked={f.published}
              disabled={!manage}
              label={`Publier « ${f.question} »`}
              onChange={async (published) => {
                if (await run(() => saveFaq({ ...f, published }), published ? 'Question publiée' : 'Question masquée')) onSaved();
              }}
            />
            <span className={p.lineText}>
              <strong>{f.question}</strong>
              <small>{f.answer}</small>
            </span>
            {manage && (
              <span className={t.rowActions}>
                <IconButton icon="edit" label={`Modifier « ${f.question} »`} onClick={() => setEditing(f)} />
                <IconButton icon="trash" label={`Supprimer « ${f.question} »`} onClick={() => setRemoving(f)} />
              </span>
            )}
          </li>
        ))}
        {entries.length === 0 && <li className={p.none}>Aucune question pour le moment.</li>}
      </ul>
      {editing && <FaqForm entry={editing} onClose={() => setEditing(null)} onSaved={onSaved} />}
      {removing && (
        <Dialog title="Supprimer cette question ?" onClose={() => setRemoving(null)}>
          <DialogText>« {removing.question} » disparaîtra de l’application. Pour la garder sans la montrer, masque-la plutôt.</DialogText>
          <DialogActions>
            <Button variant="ghost" onClick={() => setRemoving(null)}>
              Annuler
            </Button>
            <Button
              variant="danger"
              busy={busy}
              onClick={async () => {
                if (await run(() => deleteFaq(removing.id), 'Question supprimée')) {
                  setRemoving(null);
                  onSaved();
                }
              }}
            >
              Supprimer
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Card>
  );
}

function Legal({ texts, manage, onSaved }: { texts: LegalText[]; manage: boolean; onSaved: () => void }) {
  const { run } = useAction();
  return (
    <Card title="Textes légaux" hint="L’avancement de chaque texte. Leur contenu se modifie sur le site." flush>
      <ul className={p.lines}>
        {texts.map((x) => (
          <li key={x.id} className={p.line}>
            <span className={p.lineText}>
              <strong>{x.name}</strong>
              {x.status !== 'ready' && <span>{x.todo.join('. ')}.</span>}
              <small>Mis à jour le {formatDate(x.updatedAt)}</small>
            </span>
            {manage ? (
              <Select
                label={`Statut de ${x.name}`}
                value={x.status}
                onChange={async (status) => {
                  if (await run(() => setLegalStatus(x.id, status), 'Statut modifié')) onSaved();
                }}
                options={(Object.keys(LEGAL_STATUS) as LegalText['status'][]).map((k) => ({ value: k, label: LEGAL_STATUS[k].label }))}
              />
            ) : (
              <Badge tone={LEGAL_STATUS[x.status].tone}>{LEGAL_STATUS[x.status].label}</Badge>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Demo() {
  const { admin } = useAuth();
  const { busy, run } = useAction();
  const [asking, setAsking] = useState(false);
  return (
    <Card title="Données de démonstration" hint="Le dashboard n’est pas encore relié au serveur. Tes changements restent dans ce navigateur.">
      <Button icon="refresh" onClick={() => setAsking(true)}>
        Remettre la démo à zéro
      </Button>
      {asking && (
        <Dialog title="Remettre la démo à zéro ?" onClose={() => setAsking(false)}>
          <DialogText>Tout ce que tu as modifié ici est oublié : réponses, comptes supprimés, équipe et paramètres.</DialogText>
          <DialogActions>
            <Button variant="ghost" onClick={() => setAsking(false)}>
              Annuler
            </Button>
            <Button
              variant="danger"
              busy={busy}
              onClick={async () => {
                await run(async () => {
                  await resetDemo();
                  if (admin) joinTeam(admin.email, admin.name);
                });
                window.location.assign('/');
              }}
            >
              Remettre à zéro
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Card>
  );
}

export default function SettingsPage() {
  useTitle('Paramètres');
  const manage = useCan()('manage');
  const l = useList();
  const tab = pickParam(l.params, 'onglet', ['regles', 'faq', 'legal', 'demo'] as const, 'regles');
  const { data, error, reload } = useAsync(getSettings, []);

  return (
    <>
      <PageHeader title="Paramètres" lead={manage ? undefined : 'Seul un administrateur peut les modifier.'} />
      <div className={t.toolbar}>
        <Tabs
          label="Section"
          value={tab}
          onChange={(v) => l.update({ onglet: v })}
          options={[
            { value: 'regles', label: 'Règles de prêt' },
            { value: 'faq', label: 'FAQ' },
            { value: 'legal', label: 'Textes légaux' },
            { value: 'demo', label: 'Démonstration' },
          ]}
        />
      </div>
      {error ? (
        <ErrorState onRetry={reload} />
      ) : !data ? (
        <SkeletonRows rows={8} />
      ) : tab === 'regles' ? (
        <Rules settings={data} manage={manage} onSaved={reload} />
      ) : tab === 'faq' ? (
        <Faq entries={data.faq} manage={manage} onSaved={reload} />
      ) : tab === 'legal' ? (
        <Legal texts={data.legal} manage={manage} onSaved={reload} />
      ) : (
        <Demo />
      )}
    </>
  );
}
