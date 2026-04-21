// ============================================================
// app/(auth)/login/page.tsx
// ============================================================
'use client';
import { useState } from 'react';
import { signIn }   from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link   from 'next/link';
import toast  from 'react-hot-toast';

export default function LoginPage() {
  const [email, setEmail]     = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router  = useRouter();
  const params  = useSearchParams();

  // Messages contextuels
  if (params.get('verified')) toast.success('Email vérifié ! Connectez-vous.');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await signIn('credentials', { email, password, redirect: false });
    setLoading(false);

    if (res?.error === 'EMAIL_NOT_VERIFIED') {
      toast.error('Vérifiez votre email avant de vous connecter.');
    } else if (res?.error) {
      toast.error('Email ou mot de passe incorrect.');
    } else {
      router.push('/dashboard');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-light dark:bg-surface-dark px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <span className="text-4xl">🏠</span>
          <h1 className="text-2xl font-bold mt-2">Connexion à VisuNest</h1>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)}
              required placeholder="alice@example.com"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700
                         bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 outline-none
                         focus:ring-2 focus:ring-brand-500" />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Mot de passe</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)}
              required placeholder="••••••••"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700
                         bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 outline-none
                         focus:ring-2 focus:ring-brand-500" />
          </div>
          <button type="submit" disabled={loading}
            className="w-full py-3 bg-brand-500 hover:bg-brand-600 disabled:opacity-50
                       text-white font-bold rounded-xl transition-colors">
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500">
          Pas encore de compte ?{' '}
          <Link href="/register" className="text-brand-500 font-medium hover:underline">
            Créer un compte
          </Link>
        </p>
      </div>
    </div>
  );
}

// ============================================================
// app/(auth)/register/page.tsx
// ============================================================
'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link  from 'next/link';
import toast from 'react-hot-toast';

export default function RegisterPage() {
  const [name, setName]         = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const router = useRouter();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { toast.error('Minimum 8 caractères'); return; }
    setLoading(true);

    const res  = await fetch('/api/auth/register', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) { toast.error(data.error ?? 'Erreur inscription'); return; }
    toast.success('Compte créé ! Vérifiez votre email.');
    router.push('/login');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-light dark:bg-surface-dark px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <span className="text-4xl">🏠</span>
          <h1 className="text-2xl font-bold mt-2">Créer un compte VisuNest</h1>
          <p className="text-gray-500 text-sm mt-1">5 crédits offerts à l'inscription</p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          {[
            { label: 'Nom', type: 'text',     value: name,     set: setName,     placeholder: 'Alice Dupont' },
            { label: 'Email', type: 'email',  value: email,    set: setEmail,    placeholder: 'alice@example.com' },
            { label: 'Mot de passe', type: 'password', value: password, set: setPassword, placeholder: 'Min. 8 caractères' },
          ].map(f => (
            <div key={f.label} className="space-y-1">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">{f.label}</label>
              <input type={f.type} value={f.value}
                onChange={e => f.set(e.target.value)}
                required placeholder={f.placeholder}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700
                           bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 outline-none
                           focus:ring-2 focus:ring-brand-500" />
            </div>
          ))}
          <button type="submit" disabled={loading}
            className="w-full py-3 bg-brand-500 hover:bg-brand-600 disabled:opacity-50
                       text-white font-bold rounded-xl transition-colors">
            {loading ? 'Création…' : 'Créer mon compte'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500">
          Déjà un compte ?{' '}
          <Link href="/login" className="text-brand-500 font-medium hover:underline">
            Se connecter
          </Link>
        </p>
      </div>
    </div>
  );
}
