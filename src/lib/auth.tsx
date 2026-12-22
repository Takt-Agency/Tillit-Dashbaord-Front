import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { joinTeam, memberByEmail } from '@/services/admin';
import { setActor } from '@/services/core';
import type { TeamRole } from '@/types';

// Demo sign-in: any e-mail of the team with a password of 6 characters or more.
// To replace with the session of Dashboard-Back (cookie httpOnly), keeping this interface.
export type Admin = { email: string; name: string };

/** What each role may do. Dashboard-Back must check it too: hiding a button protects nothing. */
const RIGHTS = {
  /** answer, remind, suspend, invite from the waiting list */
  act: ['admin', 'support'],
  /** take data out: CSV, a person's file */
  export: ['admin', 'support'],
  /** delete people, manage the team, the messages and the settings */
  manage: ['admin'],
} as const satisfies Record<string, readonly TeamRole[]>;
export type Right = keyof typeof RIGHTS;

type Auth = {
  admin: Admin | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
};

const KEY = 'tillit-dashboard-admin';
const AuthContext = createContext<Auth | null>(null);

const read = (): Admin | null => {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const admin = JSON.parse(raw) as Admin;
    setActor(admin.name);
    joinTeam(admin.email, admin.name);
    return admin;
  } catch {
    return null;
  }
};

const nameOf = (email: string) => {
  const local = email.split('@')[0].split(/[._-]/)[0] ?? '';
  return local ? local[0].toUpperCase() + local.slice(1) : 'Équipe';
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(read);

  const signIn = useCallback(async (email: string, password: string) => {
    await new Promise((r) => setTimeout(r, 450));
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Cette adresse e-mail ne semble pas complète.');
    if (password.length < 6) throw new Error('E-mail ou mot de passe incorrect.');
    const next = { email: email.trim().toLowerCase(), name: nameOf(email.trim()) };
    try {
      sessionStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* private mode: the session simply won't survive a reload */
    }
    setActor(next.name);
    joinTeam(next.email, next.name);
    setAdmin(next);
  }, []);

  const signOut = useCallback(() => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* nothing to clear */
    }
    setAdmin(null);
  }, []);

  const value = useMemo(() => ({ admin, signIn, signOut }), [admin, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** Sends to the sign-in page when nobody is signed in, then back here. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { admin } = useAuth();
  const location = useLocation();
  if (!admin) return <Navigate to="/connexion" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

/** What the person signed in may do: `can('manage')`. */
export function useCan() {
  const { admin } = useAuth();
  // read again at each render: the role can change on the team page
  const role = (admin && memberByEmail(admin.email)?.role) ?? 'viewer';
  return (right: Right) => (RIGHTS[right] as readonly TeamRole[]).includes(role);
}
