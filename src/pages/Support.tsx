import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import s from './Support.module.css';
import t from '@/components/ui/table.module.css';
import Icon from '@/components/ui/Icon';
import { Badge, Button, cx, EmptyState, ErrorState, PageHeader, SearchField, Segmented, Select, SkeletonRows, Tabs } from '@/components/ui/Kit';
import { useCan } from '@/lib/auth';
import { formatDateTime, formatMoney, formatRelative, fullName } from '@/lib/format';
import { TICKET_CATEGORY, TICKET_STATUS } from '@/lib/labels';
import { useAction } from '@/lib/toast';
import { useAsync, useTitle } from '@/lib/useAsync';
import { pickParam, useList } from '@/lib/useList';
import { addMessage, getTicket, listTickets, updateTicket } from '@/services/api';

function Thread({ id, back, onChange }: { id: string; back: string; onChange: () => void }) {
  const can = useCan();
  const { busy, run } = useAction();
  const { data, loading, error, reload } = useAsync(() => getTicket(id), [id]);
  const [text, setText] = useState('');
  const [kind, setKind] = useState<'team' | 'note'>('team');
  // a draft belongs to its request: it is not carried over to the next one
  useEffect(() => {
    setText('');
    setKind('team');
  }, [id]);

  if (error) return <ErrorState onRetry={reload} />;
  if (!data && loading) return <SkeletonRows rows={8} />;
  if (!data)
    return (
      <EmptyState
        mascot="preoccupee"
        title="Cette demande n’existe pas"
        action={
          <Link to={back} className={s.back} style={{ display: 'inline-flex', width: 'auto' }}>
            Retour au support
          </Link>
        }
      />
    );

  const { ticket, user, loan, team } = data;
  const act = async (action: () => Promise<unknown>, done: string) => {
    const ok = await run(action, done);
    if (ok) {
      reload();
      onChange();
    }
    return ok;
  };
  const send = async () => {
    if (await act(() => addMessage(id, text.trim(), kind), kind === 'team' ? 'Réponse envoyée' : 'Note ajoutée')) setText('');
  };

  return (
    <section className={s.thread} aria-label={ticket.subject}>
      <header className={s.threadHead}>
        <div>
          <Link to={back} className={s.back}>
            <Icon name="arrowLeft" size={16} />
            Toutes les demandes
          </Link>
          <h2>{ticket.subject}</h2>
          <p>
            {user ? <Link to={`/utilisateurs/${user.id}`}>{fullName(user)}</Link> : 'Compte supprimé'}
            {loan && (
              <>
                , au sujet du prêt <Link to={`/prets/${loan.id}`}>{loan.reference}</Link> ({formatMoney(loan.amount.amount)})
              </>
            )}
          </p>
        </div>
        <Badge tone={TICKET_STATUS[ticket.status].tone}>{TICKET_STATUS[ticket.status].label}</Badge>
      </header>

      <ol className={s.messages}>
        {ticket.messages.map((m) => (
          <li key={m.id} className={cx(s.message, m.from === 'team' && s.mine, m.from === 'note' && s.note)}>
            <p className={s.bubble}>{m.text}</p>
            <small>
              {m.from === 'user' ? fullName(user) : m.from === 'note' ? `Note de ${m.author}, visible par l’équipe seulement` : m.author}, {formatDateTime(m.at)}
            </small>
          </li>
        ))}
      </ol>

      {can('act') && (
        <form
          className={cx(s.reply, kind === 'note' && s.replyNote)}
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) void send();
          }}
        >
          {ticket.status !== 'closed' && (
            <>
              <Segmented
                label="Type de message"
                value={kind}
                onChange={setKind}
                options={[
                  { value: 'team', label: 'Répondre' },
                  { value: 'note', label: 'Note interne' },
                ]}
              />
              <textarea
                aria-label={kind === 'team' ? 'Ta réponse' : 'Ta note'}
                placeholder={kind === 'team' ? `Écris à ${user?.firstName ?? 'cette personne'}` : 'Visible par l’équipe seulement'}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </>
          )}
          <div className={s.replyFoot}>
            <Select
              label="Responsable"
              value={ticket.assigneeId ?? 'none'}
              onChange={(v) => act(() => updateTicket(id, { assigneeId: v === 'none' ? null : v }), 'Responsable mis à jour')}
              options={[{ value: 'none', label: 'Sans responsable' }, ...team.map((m) => ({ value: m.id, label: m.name }))]}
            />
            <div className={t.toolbarEnd}>
              {ticket.status === 'closed' ? (
                <Button icon="refresh" busy={busy} onClick={() => act(() => updateTicket(id, { status: 'open' }), 'Demande rouverte')}>
                  Rouvrir
                </Button>
              ) : (
                <>
                  <Button icon="check" disabled={busy} onClick={() => act(() => updateTicket(id, { status: 'closed' }), 'Demande fermée')}>
                    Fermer la demande
                  </Button>
                  <Button type="submit" variant="primary" icon={kind === 'team' ? 'send' : 'plus'} busy={busy} disabled={!text.trim()}>
                    {kind === 'team' ? 'Envoyer' : 'Ajouter la note'}
                  </Button>
                </>
              )}
            </div>
          </div>
        </form>
      )}
    </section>
  );
}

export default function Support() {
  useTitle('Support');
  const { id } = useParams();
  const { search } = useLocation();
  const l = useList();
  const status = pickParam(l.params, 'statut', ['open', 'waiting', 'closed', 'all'] as const, 'open');
  const category = pickParam(l.params, 'sujet', ['all', 'disagreement', 'question', 'bug', 'account'] as const, 'all');
  const { data, error, reload } = useAsync(() => listTickets({ q: l.list.q, status, category }), [l.list.q, status, category]);

  return (
    <>
      <PageHeader title="Support" lead="Les demandes des utilisateurs. En cas de désaccord, tillit explique et aide à se parler, mais ne tranche pas." />
      <div className={t.toolbar}>
        <Tabs
          label="Statut"
          value={status}
          onChange={(v) => l.update({ statut: v })}
          options={[
            { value: 'open', label: 'À traiter', count: data?.counts.open },
            { value: 'waiting', label: 'En attente de réponse', count: data?.counts.waiting },
            { value: 'closed', label: 'Fermées', count: data?.counts.closed },
          ]}
        />
        <SearchField label="Rechercher" placeholder="Nom, sujet ou référence" value={l.q} onChange={(v) => l.update({ q: v })} />
        <Select
          label="Sujet"
          value={category}
          onChange={(v) => l.update({ sujet: v })}
          options={[{ value: 'all', label: 'Tous les sujets' }, ...(['disagreement', 'question', 'bug', 'account'] as const).map((c) => ({ value: c, label: TICKET_CATEGORY[c].label }))]}
        />
      </div>

      <div className={cx(s.box, id ? s.hasTicket : s.noTicket)}>
        {error ? (
          <ErrorState onRetry={reload} />
        ) : !data ? (
          <SkeletonRows rows={8} />
        ) : data.items.length === 0 ? (
          <div className={s.list}>
            <EmptyState mascot="confiante" title={status === 'open' && !l.q ? 'Tout est traité' : 'Aucune demande ici'} />
          </div>
        ) : (
          <ul className={s.list}>
            {data.items.map((x) => (
              <li key={x.id}>
                <Link to={`/support/${x.id}${search}`} className={cx(s.item, x.id === id && s.itemOn)} aria-current={x.id === id || undefined}>
                  <span className={s.itemTop}>
                    <strong>{x.subject}</strong>
                    <time dateTime={x.updatedAt}>{formatRelative(x.updatedAt)}</time>
                  </span>
                  <span className={s.itemText}>
                    {x.userName} : {x.messages[x.messages.length - 1].text}
                  </span>
                  <span>
                    <Badge tone={TICKET_CATEGORY[x.category].tone}>{TICKET_CATEGORY[x.category].label}</Badge>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {id ? (
          <Thread id={id} back={`/support${search}`} onChange={reload} />
        ) : (
          <div className={cx(s.thread, s.pick)}>
            <EmptyState title="Choisis une demande" text="Elle s’ouvre ici, avec le prêt et la personne concernés." />
          </div>
        )}
      </div>
    </>
  );
}
