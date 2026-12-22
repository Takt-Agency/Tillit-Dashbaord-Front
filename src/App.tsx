import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import { EmptyState } from '@/components/ui/Kit';
import { AuthProvider, RequireAuth } from '@/lib/auth';
import { ToastProvider } from '@/lib/toast';
import Audit from '@/pages/Audit';
import Changes from '@/pages/Changes';
import LoanDetail from '@/pages/LoanDetail';
import Loans from '@/pages/Loans';
import Login from '@/pages/Login';
import Messages from '@/pages/Messages';
import Overview from '@/pages/Overview';
import Repayments from '@/pages/Repayments';
import SettingsPage from '@/pages/SettingsPage';
import Statistics from '@/pages/Statistics';
import Support from '@/pages/Support';
import Team from '@/pages/Team';
import UserDetail from '@/pages/UserDetail';
import Users from '@/pages/Users';
import Waitlist from '@/pages/Waitlist';

function NotFound() {
  return (
    <EmptyState
      mascot="preoccupee"
      title="Cette page n’existe pas"
      text="Le lien est peut-être incomplet."
      action={
        <Link to="/" style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--color-violet-deep)' }}>
          Retour à la vue d’ensemble
        </Link>
      }
    />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/connexion" element={<Login />} />
            <Route
              element={
                <RequireAuth>
                  <AppLayout />
                </RequireAuth>
              }
            >
              <Route index element={<Overview />} />
              <Route path="prets" element={<Loans />} />
              <Route path="prets/:id" element={<LoanDetail />} />
              <Route path="remboursements" element={<Repayments />} />
              <Route path="reamenagements" element={<Changes />} />
              <Route path="utilisateurs" element={<Users />} />
              <Route path="utilisateurs/:id" element={<UserDetail />} />
              <Route path="support" element={<Support />} />
              <Route path="support/:id" element={<Support />} />
              <Route path="relances" element={<Messages />} />
              <Route path="liste-attente" element={<Waitlist />} />
              <Route path="statistiques" element={<Statistics />} />
              <Route path="journal" element={<Audit />} />
              <Route path="equipe" element={<Team />} />
              <Route path="parametres" element={<SettingsPage />} />
              <Route path="accueil" element={<Navigate to="/" replace />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
