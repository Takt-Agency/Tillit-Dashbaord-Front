import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import s from './AppLayout.module.css';
import Alerts from './Alerts';
import SearchBox from './SearchBox';
import Icon, { type IconName } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/Kit';
import { MASCOTS } from '@/components/ui/mascots';
import logo from '@/assets/logo-tillit-violet.webp';
import { useAuth } from '@/lib/auth';
import { TEAM_ROLE } from '@/lib/labels';
import { useAsync } from '@/lib/useAsync';
import { getNavCounts, memberByEmail, onChange } from '@/services/api';

type Item = { to: string; label: string; icon: IconName; count?: 'late' | 'changes' | 'tickets'; unit?: string; end?: boolean };

const NAV: { title: string; items: Item[] }[] = [
  {
    title: 'Suivi',
    items: [
      { to: '/', label: 'Vue d’ensemble', icon: 'home', end: true },
      { to: '/prets', label: 'Prêts', icon: 'loan', count: 'late', unit: 'en retard' },
      { to: '/remboursements', label: 'Remboursements', icon: 'coins' },
      { to: '/reamenagements', label: 'Réaménagements', icon: 'swap', count: 'changes', unit: 'en attente' },
    ],
  },
  {
    title: 'Personnes',
    items: [
      { to: '/utilisateurs', label: 'Utilisateurs', icon: 'users' },
      { to: '/support', label: 'Support', icon: 'chat', count: 'tickets', unit: 'à traiter' },
      { to: '/relances', label: 'Relances', icon: 'bell' },
      { to: '/liste-attente', label: 'Liste d’attente', icon: 'list' },
    ],
  },
  {
    title: 'Pilotage',
    items: [
      { to: '/statistiques', label: 'Statistiques', icon: 'chart' },
      { to: '/journal', label: 'Journal', icon: 'history' },
      { to: '/equipe', label: 'Équipe', icon: 'team' },
      { to: '/parametres', label: 'Paramètres', icon: 'settings' },
    ],
  },
];

/** The frame of every page: the floating white menu (a drawer on small screens) and the top bar. */
export default function AppLayout() {
  const { admin, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  // the counters follow what the team does on the pages
  const [changes, setChanges] = useState(0);
  useEffect(() => onChange(() => setChanges((n) => n + 1)), []);
  const counts = useAsync(getNavCounts, [location.key, changes]);
  const role = admin && memberByEmail(admin.email)?.role;

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const mascot = MASCOTS.guide;

  return (
    <div className={s.app}>
      <a className={s.skip} href="#contenu">
        Aller au contenu
      </a>

      <aside className={`${s.sidebar} ${open ? s.sidebarOpen : ''}`} aria-label="Menu principal">
        <Link to="/" className={s.brand} aria-label="tillit, vue d’ensemble">
          <img src={logo} alt="" width={600} height={210} />
        </Link>

        <nav className={s.nav}>
          {NAV.map((group) => (
            <div key={group.title}>
              <p className={s.navTitle}>{group.title}</p>
              <ul>
                {group.items.map((item) => {
                  const count = item.count ? counts.data?.[item.count] : undefined;
                  return (
                    <li key={item.to}>
                      <NavLink to={item.to} end={item.end} className={({ isActive }) => `${s.navLink} ${isActive ? s.navLinkOn : ''}`}>
                        <Icon name={item.icon} size={19} />
                        <span className={s.navLabel}>{item.label}</span>
                        {!!count && (
                          <span className={`${s.navCount} num`}>
                            {count}
                            <span className="sr-only"> {item.unit}</span>
                          </span>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className={s.reminder}>
          <img src={mascot.src} width={mascot.width} height={mascot.height} alt="" />
          <p>L’argent ne passe jamais par tillit. On suit des accords, pas des fonds.</p>
        </div>
      </aside>
      {open && <button type="button" className={s.scrim} aria-label="Fermer le menu" onClick={() => setOpen(false)} />}

      <div className={s.main}>
        <header className={s.topbar}>
          <button type="button" className={s.menuButton} aria-label="Ouvrir le menu" aria-expanded={open} onClick={() => setOpen(true)}>
            <Icon name="menu" size={22} />
          </button>
          <SearchBox />
          <div className={s.account}>
            <Alerts changes={changes} />
            <span className={s.accountAvatar} aria-hidden="true">
              {admin?.name[0]}
            </span>
            <span className={s.accountText}>
              <strong>{admin?.name}</strong>
              <small>{role ? TEAM_ROLE[role].label : admin?.email}</small>
            </span>
            <IconButton icon="logout" label="Se déconnecter" onClick={signOut} />
          </div>
        </header>

        <main id="contenu" className={s.content} tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
