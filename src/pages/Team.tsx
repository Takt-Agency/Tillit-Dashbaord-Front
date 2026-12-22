import { useState, type FormEvent } from 'react';
import p from './pages.module.css';
import t from '@/components/ui/table.module.css';
import DataTable, { Two, type Column } from '@/components/ui/DataTable';
import Dialog, { DialogActions, DialogText } from '@/components/ui/Dialog';
import { Avatar, Badge, Button, Card, IconButton, Input, PageHeader, Select } from '@/components/ui/Kit';
import { useAuth, useCan } from '@/lib/auth';
import { formatRelative } from '@/lib/format';
import { TEAM_ROLE } from '@/lib/labels';
import { useAction } from '@/lib/toast';
import { useAsync, useTitle } from '@/lib/useAsync';
import { inviteMember, listTeam, removeMember, setMemberRole } from '@/services/api';
import type { TeamMember, TeamRole } from '@/types';

const ROLES = Object.keys(TEAM_ROLE) as TeamRole[];

function Invite({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { busy, run } = useAction();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<TeamRole>('support');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => inviteMember({ name, email, role }), `${name.trim()} fait partie de l’équipe`)) {
      onDone();
      onClose();
    }
  };
  return (
    <Dialog title="Ajouter un membre" onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'grid', gap: 16 }}>
        <Input label="Nom">
          <input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="off" />
        </Input>
        <Input label="Adresse e-mail">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="off" />
        </Input>
        <Input label="Rôle" hint={TEAM_ROLE[role].hint}>
          <select value={role} onChange={(e) => setRole(e.target.value as TeamRole)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {TEAM_ROLE[r].label}
              </option>
            ))}
          </select>
        </Input>
        <DialogActions>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" variant="primary" busy={busy} disabled={!name.trim() || !email.trim()}>
            Ajouter
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function Team() {
  useTitle('Équipe');
  const { admin } = useAuth();
  const manage = useCan()('manage');
  const { busy, run } = useAction();
  const { data, loading, error, reload } = useAsync(listTeam, []);
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<TeamMember | null>(null);

  const columns: Column<TeamMember>[] = [
    {
      key: 'name',
      label: 'Membre',
      cell: (m) => {
        const [firstName, ...rest] = m.name.split(' ');
        return (
          <span className={t.person}>
            <Avatar user={{ id: m.id, email: m.email, firstName, lastName: rest.join(' ') || null }} size={40} />
            <Two top={m.email === admin?.email ? `${m.name} (toi)` : m.name} sub={m.email} />
          </span>
        );
      },
    },
    {
      key: 'role',
      label: 'Rôle',
      // nobody changes their own role: it is too easy to lock oneself out
      cell: (m) =>
        manage && m.email !== admin?.email ? (
          <Select
            label={`Rôle de ${m.name}`}
            value={m.role}
            onChange={async (role) => {
              if (await run(() => setMemberRole(m.id, role), 'Rôle modifié')) reload();
            }}
            options={ROLES.map((r) => ({ value: r, label: TEAM_ROLE[r].label }))}
          />
        ) : (
          TEAM_ROLE[m.role].label
        ),
    },
    { key: 'status', label: 'Statut', cell: (m) => (m.status === 'active' ? <Badge tone="green">Actif</Badge> : <Badge tone="amber">Invité</Badge>) },
    { key: 'last', label: 'Dernière connexion', cell: (m) => (m.lastActiveAt ? formatRelative(m.lastActiveAt) : 'Jamais') },
    ...(manage ? [{ key: 'actions', label: '', right: true, cell: (m: TeamMember) => m.email !== admin?.email && <IconButton icon="trash" label={`Retirer ${m.name}`} onClick={() => setRemoving(m)} /> }] : []),
  ];

  return (
    <>
      <PageHeader
        title="Équipe"
        lead="Qui a accès au dashboard, et ce que chacun peut y faire."
        actions={
          manage && (
            <Button variant="primary" icon="plus" onClick={() => setInviting(true)}>
              Ajouter un membre
            </Button>
          )
        }
      />
      <div className={p.page}>
        <Card flush>
          <DataTable columns={columns} data={data && { items: data, total: data.length, page: 1, pageSize: data.length }} loading={loading} error={error} reload={reload} unit="membres" empty={null} />
        </Card>
        <Card title="Les rôles" flush>
          <ul className={p.lines}>
            {ROLES.map((r) => (
              <li key={r} className={p.line}>
                <span className={p.lineText}>
                  <strong>{TEAM_ROLE[r].label}</strong>
                  <small>{TEAM_ROLE[r].hint}</small>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      {inviting && <Invite onClose={() => setInviting(false)} onDone={reload} />}
      {removing && (
        <Dialog title={`Retirer ${removing.name} ?`} onClose={() => setRemoving(null)}>
          <DialogText>Cette personne n’aura plus accès au dashboard. Ses demandes en cours seront sans responsable.</DialogText>
          <DialogActions>
            <Button variant="ghost" onClick={() => setRemoving(null)}>
              Annuler
            </Button>
            <Button
              variant="danger"
              busy={busy}
              onClick={async () => {
                if (await run(() => removeMember(removing.id), 'Membre retiré')) {
                  setRemoving(null);
                  reload();
                }
              }}
            >
              Retirer de l’équipe
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
