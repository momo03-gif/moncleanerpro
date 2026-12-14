'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, redirectPathForRole } from '@/contexts/AuthContext';
import Logo from '@/components/Logo';

const inputDark = { backgroundColor: '#1A1A1A', border: '1px solid #2E2E2E', color: '#F5F5F5', outline: 'none' };

export default function LoginPage() {
  const { user, login, isLoading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isLoading && user) router.replace(redirectPathForRole(user.role));
  }, [user, isLoading, router]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const found = await login(email.trim().toLowerCase(), password);
    if (!found) {
      setError('Identifiants incorrects ou compte en attente de validation.');
    }
    setLoading(false);
  }

  return (
    <div className="login-page min-h-screen flex items-center justify-center" style={{ backgroundColor: '#0D0D0D' }}>
      <div className="w-full max-w-sm px-6">

        {/* Logo */}
        <div className="mb-10 flex flex-col items-center text-center">
          <Logo size={40} tone="dark" />
          <p className="text-sm mt-3" style={{ color: '#5A5550' }}>Plateforme professionnelle de nettoyage</p>
        </div>

        {/* Login card */}
        <div className="rounded-2xl p-8" style={{ backgroundColor: '#141414', border: '1px solid #242424' }}>
          <h2 className="text-lg font-semibold mb-6" style={{ color: '#F5F5F5' }}>Connexion</h2>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              {/* Email, ou numéro de téléphone pour les intervenants de notre réseau. */}
              <label className="block text-xs font-medium mb-2 uppercase tracking-wider" style={{ color: '#6A6058' }}>Email ou téléphone</label>
              <input type="text" value={email} onChange={e => setEmail(e.target.value)} required
                autoComplete="username" autoCapitalize="none" spellCheck={false}
                placeholder="votre@email.com ou 06 12 34 56 78" className="w-full px-4 py-3 rounded-xl text-sm transition-all"
                style={inputDark}
                onFocus={e => (e.currentTarget.style.borderColor = '#C9A84C')}
                onBlur={e => (e.currentTarget.style.borderColor = '#2E2E2E')} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-2 uppercase tracking-wider" style={{ color: '#6A6058' }}>Mot de passe</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} required
                placeholder="••••••••" className="w-full px-4 py-3 rounded-xl text-sm transition-all"
                style={inputDark}
                onFocus={e => (e.currentTarget.style.borderColor = '#C9A84C')}
                onBlur={e => (e.currentTarget.style.borderColor = '#2E2E2E')} />
            </div>

            {error && (
              <p className="text-xs text-center py-2 px-3 rounded-lg" style={{ backgroundColor: '#3A1A1A', color: '#F87171' }}>{error}</p>
            )}

            <button type="submit" disabled={loading}
              className="w-full py-3.5 rounded-xl font-semibold text-sm transition-all mt-2 disabled:opacity-50"
              style={{ backgroundColor: '#C9A84C', color: '#0D0D0D' }}
              onMouseEnter={e => !loading && (e.currentTarget.style.backgroundColor = '#D4B86A')}
              onMouseLeave={e => !loading && (e.currentTarget.style.backgroundColor = '#C9A84C')}>
              {loading ? 'Connexion...' : 'Se connecter'}
            </button>
          </form>
        </div>

        {/* Visiteur sans compte (souvent arrivé par Google Play) : il doit pouvoir
            demander un ménage sans créer de compte. Le devis en ligne et la prise
            de rendez-vous fonctionnent aussi sur app.moncleanerpro.fr, donc on
            reste dans l'application. */}
        <div className="mt-4 rounded-2xl p-5 text-center" style={{ backgroundColor: '#141414', border: '1px solid #242424' }}>
          <p className="text-sm font-semibold mb-1" style={{ color: '#F5F5F5' }}>Pas encore client ?</p>
          <p className="text-xs mb-4" style={{ color: '#6A6058' }}>Ménage à domicile, location Airbnb, bureaux : demandez votre devis, sans créer de compte.</p>
          <button onClick={() => router.push('/devis-en-ligne')}
            className="w-full py-3 rounded-xl text-sm font-semibold transition-all"
            style={{ backgroundColor: '#C9A84C', color: '#0D0D0D' }}>
            Demander un ménage
          </button>
          <a href="tel:+33783431700" className="inline-block mt-3 text-xs" style={{ color: '#A8A09A' }}>
            ou appelez-nous au 07 83 43 17 00
          </a>
        </div>

        {/* Register hotel CTA */}
        <div className="mt-4">
          <button onClick={() => router.push('/register')}
            className="w-full py-3 rounded-xl text-sm font-medium border transition-all"
            style={{ borderColor: '#2E2E2E', color: '#C9A84C', backgroundColor: 'transparent' }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = '#C9A84C'; e.currentTarget.style.backgroundColor = '#C9A84C10'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = '#2E2E2E'; e.currentTarget.style.backgroundColor = 'transparent'; }}>
            Créer un compte partenaire
          </button>
        </div>

        {/* Intervenants extérieurs (nettoyage, artisans) : petit bouton à part, hors « compte partenaire » */}
        <div className="mt-6 pt-5 border-t text-center" style={{ borderColor: '#1F1F1F' }}>
          <p className="text-xs mb-2" style={{ color: '#5A5550' }}>Professionnel du nettoyage ou artisan ?</p>
          <button onClick={() => router.push('/register/prestataire')}
            className="inline-flex items-center px-4 py-2 rounded-full text-xs font-medium border transition-all"
            style={{ borderColor: '#2E2E2E', color: '#A8A09A', backgroundColor: 'transparent' }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = '#C9A84C'; e.currentTarget.style.color = '#C9A84C'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = '#2E2E2E'; e.currentTarget.style.color = '#A8A09A'; }}>
            Rejoindre notre réseau d’intervenants
          </button>
        </div>

      </div>
    </div>
  );
}
