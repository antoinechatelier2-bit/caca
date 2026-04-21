// ============================================================
// app/layout.tsx  (Root layout)
// ============================================================
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Providers } from './providers';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title:       'VisuNest – Transformez vos pièces par IA',
  description: 'Redesignez votre intérieur avec l\'intelligence artificielle.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className={inter.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

// ============================================================
// app/providers.tsx
// ============================================================
'use client';
import { SessionProvider } from 'next-auth/react';
import { ThemeProvider } from 'next-themes';
import { Toaster } from 'react-hot-toast';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
        {children}
        <Toaster position="bottom-right" />
      </ThemeProvider>
    </SessionProvider>
  );
}

// ============================================================
// app/globals.css
// ============================================================
/* Remplacez le contenu par : */
/*
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  body {
    @apply bg-surface-light dark:bg-surface-dark text-gray-900 dark:text-gray-100;
  }
}
*/

// ============================================================
// app/(dashboard)/layout.tsx
// ============================================================
import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import Sidebar              from '@/components/layout/Sidebar';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) redirect('/login');

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
}

// ============================================================
// app/(dashboard)/dashboard/page.tsx
// ============================================================
'use client';
import { useState } from 'react';
import UploadZone   from '@/components/dashboard/UploadZone';
import StylePicker  from '@/components/dashboard/StylePicker';
import toast        from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import { Sparkles }  from 'lucide-react';

export default function DashboardPage() {
  const [imageUrl, setImageUrl] = useState('');
  const [style, setStyle]       = useState('japandi');
  const [count, setCount]       = useState(1);
  const [loading, setLoading]   = useState(false);
  const router = useRouter();

  const handleGenerate = async () => {
    if (!imageUrl) { toast.error('Uploadez d\'abord une image'); return; }
    setLoading(true);

    const res  = await fetch('/api/transformations/create', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ imageUrl, style, count }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) { toast.error(data.error ?? 'Erreur'); return; }
    toast.success(`Génération lancée ! ${data.creditsDeducted} crédit(s) déduit(s)`);
    router.push(`/results/${data.transformationId}`);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Studio IA 🏠</h1>
        <p className="text-gray-500 mt-1">Uploadez une photo et choisissez un style.</p>
      </div>

      {/* Upload */}
      <section className="space-y-3">
        <h2 className="font-semibold text-lg">1. Votre photo</h2>
        <UploadZone onUploaded={setImageUrl} />
      </section>

      {/* Style */}
      <section className="space-y-3">
        <h2 className="font-semibold text-lg">2. Style de transformation</h2>
        <StylePicker selected={style} onChange={setStyle} />
      </section>

      {/* Nombre de variantes */}
      <section className="space-y-3">
        <h2 className="font-semibold text-lg">3. Nombre de variantes</h2>
        <div className="flex gap-3">
          {[1, 2, 3].map(n => (
            <button key={n} onClick={() => setCount(n)}
              className={`flex-1 py-3 rounded-xl border-2 font-semibold transition-colors ${
                count === n
                  ? 'border-brand-500 bg-brand-500 text-white'
                  : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'
              }`}>
              {n} crédit{n > 1 ? 's' : ''}
            </button>
          ))}
        </div>
      </section>

      {/* Bouton générer */}
      <button onClick={handleGenerate} disabled={!imageUrl || loading}
        className="w-full py-4 bg-brand-500 hover:bg-brand-600 disabled:opacity-50
                   text-white font-bold rounded-2xl flex items-center justify-center gap-2
                   transition-colors text-lg">
        <Sparkles size={20} />
        {loading ? 'Génération en cours...' : `Transformer (${count} crédit${count > 1 ? 's' : ''})`}
      </button>
    </div>
  );
}

// ============================================================
// app/(dashboard)/results/[id]/page.tsx
// ============================================================
'use client';
import { useEffect, useState } from 'react';
import BeforeAfterSlider from '@/components/results/BeforeAfterSlider';
import ResultGallery     from '@/components/results/ResultGallery';
import { Loader2 }       from 'lucide-react';

export default function ResultsPage({ params }: { params: { id: string } }) {
  const [data, setData]     = useState<any>(null);
  const [error, setError]   = useState('');

  // Polling tant que status === 'processing'
  useEffect(() => {
    let interval: any;
    const fetch_ = async () => {
      const res = await fetch(`/api/transformations/${params.id}`);
      const json = await res.json();
      setData(json);
      if (json.status === 'done' || json.status === 'failed') clearInterval(interval);
    };
    fetch_();
    interval = setInterval(fetch_, 3000);
    return () => clearInterval(interval);
  }, [params.id]);

  if (!data) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin" /></div>;

  if (data.status === 'processing') return (
    <div className="flex flex-col items-center justify-center h-64 gap-4">
      <Loader2 className="animate-spin text-brand-500" size={40} />
      <p className="text-lg font-medium">Génération en cours… ✨</p>
      <p className="text-gray-500 text-sm">Cela peut prendre 15 à 30 secondes</p>
    </div>
  );

  if (data.status === 'failed') return (
    <div className="text-center text-red-500 mt-20">
      <p className="text-xl font-bold">Échec de la génération 😔</p>
      <p className="text-sm mt-2">{data.error_message}</p>
    </div>
  );

  const firstResult = data.results?.[0]?.url;

  return (
    <div className="max-w-4xl mx-auto space-y-10">
      <div>
        <h1 className="text-3xl font-bold">Résultats ✨</h1>
        <p className="text-gray-500 mt-1">Style : <span className="font-medium capitalize">{data.style}</span></p>
      </div>

      {/* Slider avant/après */}
      {firstResult && (
        <section className="space-y-3">
          <h2 className="font-semibold text-lg">Comparaison Avant / Après</h2>
          <BeforeAfterSlider beforeUrl={data.original_image_url} afterUrl={firstResult} />
        </section>
      )}

      {/* Galerie */}
      <section className="space-y-3">
        <h2 className="font-semibold text-lg">Toutes les variantes</h2>
        <ResultGallery results={data.results} originalUrl={data.original_image_url} />
      </section>
    </div>
  );
}

// ============================================================
// app/(dashboard)/history/page.tsx
// ============================================================
'use client';
import useSWR    from 'swr';
import Image     from 'next/image';
import Link      from 'next/link';
import { Clock, ChevronRight } from 'lucide-react';
import { STYLE_LABELS } from '@/lib/stability';

const fetcher = (url: string) => fetch(url).then(r => r.json());

const STATUS_COLORS: Record<string, string> = {
  done:       'bg-green-100 text-green-700',
  processing: 'bg-yellow-100 text-yellow-700',
  failed:     'bg-red-100 text-red-700',
};

export default function HistoryPage() {
  const { data, isLoading } = useSWR('/api/transformations/history', fetcher);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Historique</h1>
        <p className="text-gray-500 mt-1">Toutes vos transformations</p>
      </div>

      {isLoading && <div className="space-y-4">{[...Array(3)].map((_, i) => (
        <div key={i} className="animate-pulse h-24 bg-gray-200 dark:bg-gray-700 rounded-2xl" />
      ))}</div>}

      {data?.transformations?.length === 0 && (
        <div className="text-center py-20 text-gray-400">
          <Clock size={48} className="mx-auto mb-4 opacity-30" />
          <p>Aucune transformation pour l'instant.</p>
        </div>
      )}

      <div className="space-y-3">
        {data?.transformations?.map((t: any) => (
          <Link key={t.id} href={`/results/${t.id}`}
            className="flex items-center gap-4 p-4 bg-white dark:bg-gray-900
                       border border-gray-200 dark:border-gray-800 rounded-2xl hover:shadow-md transition-shadow">
            <div className="relative w-20 h-16 rounded-xl overflow-hidden shrink-0">
              <Image src={t.original_image_url} alt="Original" fill className="object-cover" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold truncate">{(STYLE_LABELS as any)[t.style] ?? t.style}</p>
              <p className="text-sm text-gray-500">{new Date(t.created_at).toLocaleDateString('fr-FR')}</p>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[t.status] ?? ''}`}>
                {t.status}
              </span>
            </div>
            <ChevronRight className="text-gray-400 shrink-0" size={20} />
          </Link>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// app/(dashboard)/profile/page.tsx
// ============================================================
'use client';
import useSWR from 'swr';
import { User, Coins } from 'lucide-react';
import Link from 'next/link';

const fetcher = (url: string) => fetch(url).then(r => r.json());

export default function ProfilePage() {
  const { data } = useSWR('/api/user/profile', fetcher);

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <h1 className="text-3xl font-bold">Mon profil</h1>

      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-brand-500 flex items-center justify-center text-white text-xl font-bold">
            {data?.name?.[0]?.toUpperCase() ?? '?'}
          </div>
          <div>
            <p className="font-bold text-xl">{data?.name}</p>
            <p className="text-gray-500 text-sm">{data?.email}</p>
          </div>
        </div>

        <hr className="border-gray-200 dark:border-gray-700" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
            <Coins className="text-brand-500" size={20} />
            <span className="font-semibold">{data?.credits ?? 0} crédits restants</span>
          </div>
          <Link href="/buy-credits"
            className="text-sm text-brand-500 font-medium hover:underline">
            Acheter des crédits →
          </Link>
        </div>

        <p className="text-sm text-gray-400">
          Membre depuis {data?.created_at ? new Date(data.created_at).toLocaleDateString('fr-FR') : '…'}
        </p>
      </div>
    </div>
  );
}

// ============================================================
// app/(dashboard)/buy-credits/page.tsx
// ============================================================
'use client';
import { useState } from 'react';
import { CREDIT_PACKS } from '@/lib/stripe';
import { Sparkles, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

export default function BuyCreditsPage() {
  const [loading, setLoading] = useState<string | null>(null);
  const params = useSearchParams();

  useEffect(() => {
    if (params.get('success')) toast.success('Paiement réussi ! Vos crédits ont été ajoutés.');
    if (params.get('canceled')) toast.error('Paiement annulé.');
  }, [params]);

  const handleCheckout = async (packId: string) => {
    setLoading(packId);
    const res  = await fetch('/api/stripe/checkout', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body:   JSON.stringify({ pack: packId }),
    });
    const data = await res.json();
    setLoading(null);
    if (data.checkoutUrl) window.location.href = data.checkoutUrl;
    else toast.error('Erreur paiement');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Acheter des crédits</h1>
        <p className="text-gray-500 mt-1">1 crédit = 1 transformation générée par IA</p>
      </div>

      <div className="grid gap-4">
        {CREDIT_PACKS.map(pack => (
          <div key={pack.id}
            className={`relative border-2 rounded-2xl p-6 flex items-center justify-between gap-4 ${
              pack.popular
                ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/10'
                : 'border-gray-200 dark:border-gray-700'
            }`}>
            {pack.popular && (
              <span className="absolute -top-3 left-6 bg-brand-500 text-white text-xs px-3 py-1 rounded-full font-medium">
                Populaire
              </span>
            )}
            <div>
              <p className="font-bold text-xl">{pack.label}</p>
              <p className="text-gray-500">{pack.credits} crédits</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold">{pack.price.toFixed(2)} €</p>
              <p className="text-sm text-gray-400">{(pack.price / pack.credits).toFixed(2)} €/crédit</p>
            </div>
            <button onClick={() => handleCheckout(pack.id)}
              disabled={loading === pack.id}
              className="bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white
                         font-semibold px-6 py-3 rounded-xl transition-colors flex items-center gap-2">
              <Sparkles size={16} />
              {loading === pack.id ? '…' : 'Acheter'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// app/admin/page.tsx
// ============================================================
import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { supabaseAdmin }    from '@/lib/supabase';

export default async function AdminPage() {
  const session = await getServerSession();
  if (!session || (session.user as any).role !== 'admin') redirect('/dashboard');

  const [users, transfo, purchases] = await Promise.all([
    supabaseAdmin.from('users').select('id, email, name, credits, role, created_at').order('created_at', { ascending: false }).limit(50),
    supabaseAdmin.from('transformations').select('id, status, style, created_at').order('created_at', { ascending: false }).limit(20),
    supabaseAdmin.from('purchases').select('credits_bought, amount_paid, status, created_at').eq('status', 'completed'),
  ]);

  const totalRevenue = (purchases.data ?? []).reduce((s, p) => s + p.amount_paid, 0) / 100;

  return (
    <div className="max-w-5xl mx-auto space-y-8 p-6">
      <h1 className="text-3xl font-bold">🛡️ Admin Panel</h1>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Utilisateurs',     value: users.data?.length },
          { label: 'Transformations',  value: transfo.data?.length },
          { label: 'Revenus',          value: `${totalRevenue.toFixed(2)} €` },
        ].map(s => (
          <div key={s.label} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6">
            <p className="text-gray-500 text-sm">{s.label}</p>
            <p className="text-3xl font-bold mt-1">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tableau utilisateurs */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="font-semibold">Utilisateurs récents</h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 dark:bg-gray-800">
            <tr>
              {['Email', 'Nom', 'Crédits', 'Rôle', 'Inscription'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-gray-500 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.data?.map(u => (
              <tr key={u.id} className="border-t border-gray-100 dark:border-gray-800">
                <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{u.email}</td>
                <td className="px-4 py-3">{u.name}</td>
                <td className="px-4 py-3 font-medium text-brand-600">{u.credits}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${u.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'}`}>
                    {u.role}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-400">{new Date(u.created_at).toLocaleDateString('fr-FR')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================
// app/(public)/page.tsx  (Landing page)
// ============================================================
import Link from 'next/link';
import ExamplesGrid from '@/components/examples/ExamplesGrid';
import { ArrowRight, Sparkles, Shield, Zap } from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-950">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 max-w-7xl mx-auto">
        <div className="flex items-center gap-2 font-bold text-xl">
          <span>🏠</span> VisuNest
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login"   className="text-gray-600 dark:text-gray-300 hover:underline text-sm">Connexion</Link>
          <Link href="/register" className="bg-brand-500 hover:bg-brand-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors">
            Commencer gratuitement
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-4xl mx-auto text-center px-6 py-24">
        <h1 className="text-5xl md:text-6xl font-extrabold leading-tight">
          Transformez vos pièces<br />
          <span className="text-brand-500">avec l'IA</span> ✨
        </h1>
        <p className="mt-6 text-xl text-gray-500 max-w-2xl mx-auto">
          Uploadez une photo de votre salon, chambre ou jardin. Choisissez un style.
          Obtenez un rendu photoréaliste en quelques secondes.
        </p>
        <div className="flex gap-4 justify-center mt-10">
          <Link href="/register"
            className="flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white font-bold px-8 py-4 rounded-2xl text-lg transition-colors">
            Essayer maintenant <ArrowRight size={20} />
          </Link>
          <a href="#examples"
            className="flex items-center gap-2 border-2 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-bold px-8 py-4 rounded-2xl text-lg hover:border-brand-400 transition-colors">
            Voir des exemples
          </a>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-5xl mx-auto px-6 py-16 grid md:grid-cols-3 gap-8">
        {[
          { icon: <Zap className="text-brand-500" />,     title: 'Rapide',   desc: 'Résultat en moins de 30 secondes' },
          { icon: <Sparkles className="text-brand-500" />, title: '7 styles', desc: 'Japandi, Boho, Industriel, et plus…' },
          { icon: <Shield className="text-brand-500" />,   title: 'Sécurisé', desc: 'Vos photos sont privées et protégées' },
        ].map(f => (
          <div key={f.title} className="text-center space-y-3">
            <div className="w-12 h-12 bg-brand-50 dark:bg-brand-900/20 rounded-2xl flex items-center justify-center mx-auto">
              {f.icon}
            </div>
            <p className="font-bold text-lg">{f.title}</p>
            <p className="text-gray-500">{f.desc}</p>
          </div>
        ))}
      </section>

      {/* Exemples */}
      <section id="examples" className="max-w-7xl mx-auto px-6 py-16">
        <h2 className="text-3xl font-bold text-center mb-10">Exemples de transformations</h2>
        <ExamplesGrid />
      </section>

      {/* CTA bas */}
      <section className="bg-brand-500 py-20 text-center text-white">
        <h2 className="text-4xl font-extrabold">Prêt à transformer votre intérieur ?</h2>
        <p className="mt-4 text-brand-100 text-lg">Commencez avec 5 crédits offerts à l'inscription.</p>
        <Link href="/register"
          className="mt-8 inline-flex items-center gap-2 bg-white text-brand-600 font-bold px-8 py-4 rounded-2xl text-lg hover:bg-gray-100 transition-colors">
          Créer mon compte gratuit <ArrowRight size={20} />
        </Link>
      </section>

      <footer className="text-center py-8 text-gray-400 text-sm">
        © 2025 VisuNest · Mentions légales · Politique de confidentialité
      </footer>
    </div>
  );
}
