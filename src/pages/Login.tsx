import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import s from './Login.module.css';
import { Button } from '@/components/ui/Kit';
import { MASCOTS } from '@/components/ui/mascots';
import logo from '@/assets/logo-tillit-violet.webp';
import logoWhite from '@/assets/logo-tillit-blanc.webp';
import { useAuth } from '@/lib/auth';
import { useTitle } from '@/lib/useAsync';

export default function Login() {
  useTitle('Connexion');
  const { admin, signIn } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (admin) return <Navigate to={from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const mascot = MASCOTS.confiante;

  return (
    <div className={s.page}>
      <section className={s.stage} aria-hidden="true">
        <div className={s.arches} />
        <img className={s.stageLogo} src={logoWhite} alt="" width={600} height={210} />
        <div className={s.stageText}>
          <p className={s.eyebrow}>Espace de l’équipe</p>
          <p className={s.stageTitle}>
            Suivre les prêts entre proches, <span>sans jamais toucher à l’argent.</span>
          </p>
        </div>
        <img className={s.mascot} src={mascot.src} width={mascot.width} height={mascot.height} alt="" />
        <span className={s.sticker}>Simple entre nous</span>
      </section>

      <section className={s.panel}>
        <form className={s.form} onSubmit={submit} noValidate>
          <img className={s.formLogo} src={logo} alt="tillit" width={600} height={210} />
          <h1 className={s.title}>Connexion au dashboard</h1>
          <p className={s.lead}>Réservé à l’équipe tillit. Utilise ton adresse professionnelle.</p>

          <label className={s.label}>
            Adresse e-mail
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="prenom@tillitapp.fr"
              required
              aria-invalid={!!error}
            />
          </label>
          <label className={s.label}>
            Mot de passe
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              aria-invalid={!!error}
            />
          </label>

          {error && (
            <p className={s.error} role="alert">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" busy={busy} className={s.submit}>
            Se connecter
          </Button>
          <p className={s.demo}>Version de démonstration&nbsp;: toute adresse e-mail et un mot de passe de 6 caractères ou plus.</p>
        </form>
      </section>
    </div>
  );
}
