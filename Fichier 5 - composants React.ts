// ============================================================
// components/layout/Sidebar.tsx
// ============================================================
'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { Home, Image, Clock, User, CreditCard, LogOut, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';
import CreditsBadge from '@/components/dashboard/CreditsBadge';
import ThemeToggle from './ThemeToggle';

const navItems = [
  { href: '/dashboard',    label: 'Studio',      icon: Home },
  { href: '/history',      label: 'Historique',  icon: Clock },
  { href: '/profile',      label: 'Profil',      icon: User },
  { href: '/buy-credits',  label: 'Crédits',     icon: CreditCard },
];

export default function Sidebar() {
  const path    = usePathname();
  const { data } = useSession();
  const isAdmin = (data?.user as any)?.role === 'admin';

  return (
    <aside className="flex flex-col w-64 h-screen bg-white dark:bg-gray-900
                      border-r border-gray-200 dark:border-gray-800 p-4 shrink-0">
      {/* Logo */}
      <Link href="/dashboard" className="flex items-center gap-2 mb-8 px-2">
        <span className="text-2xl">🏠</span>
        <span className="font-bold text-xl text-brand-600 dark:text-brand-400">VisuNest</span>
      </Link>

      {/* Navigation */}
      <nav className="flex-1 space-y-1">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors',
              path === href
                ? 'bg-brand-500 text-white'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
            )}>
            <Icon size={18} />
            {label}
          </Link>
        ))}
        {isAdmin && (
          <Link href="/admin"
            className={cn('flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium',
              path === '/admin' ? 'bg-brand-500 text-white' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800')}>
            <Shield size={18} /> Admin
          </Link>
        )}
      </nav>

      {/* Bas : crédits + déconnexion */}
      <div className="space-y-3 pt-4 border-t border-gray-200 dark:border-gray-800">
        <CreditsBadge />
        <div className="flex items-center justify-between">
          <ThemeToggle />
          <button onClick={() => signOut({ callbackUrl: '/' })}
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-red-500 transition-colors">
            <LogOut size={16} /> Déconnexion
          </button>
        </div>
      </div>
    </aside>
  );
}

// ============================================================
// components/layout/ThemeToggle.tsx
// ============================================================
'use client';
import { useTheme } from 'next-themes';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

// ============================================================
// components/dashboard/CreditsBadge.tsx
// ============================================================
'use client';
import useSWR from 'swr';
import { Coins } from 'lucide-react';
import Link from 'next/link';

const fetcher = (url: string) => fetch(url).then(r => r.json());

export default function CreditsBadge() {
  const { data } = useSWR('/api/user/credits', fetcher, { refreshInterval: 10000 });
  return (
    <Link href="/buy-credits"
      className="flex items-center gap-2 px-3 py-2 bg-brand-50 dark:bg-brand-900/20
                 rounded-xl text-brand-700 dark:text-brand-300 text-sm font-medium hover:opacity-80">
      <Coins size={16} />
      <span>{data?.credits ?? '—'} crédit{data?.credits !== 1 ? 's' : ''}</span>
    </Link>
  );
}

// ============================================================
// components/dashboard/UploadZone.tsx
// ============================================================
'use client';
import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, ImageIcon, X } from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import toast from 'react-hot-toast';

interface Props { onUploaded: (url: string) => void; }

export default function UploadZone({ onUploaded }: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onDrop = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;

    setPreview(URL.createObjectURL(file));
    setLoading(true);

    const fd = new FormData();
    fd.append('file', file);

    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) { toast.error(data.error ?? 'Erreur upload'); return; }
    toast.success('Image uploadée !');
    onUploaded(data.url);
  }, [onUploaded]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { 'image/jpeg': [], 'image/png': [], 'image/webp': [] },
    maxSize: 10 * 1024 * 1024, multiple: false,
  });

  if (preview) return (
    <div className="relative rounded-2xl overflow-hidden aspect-video w-full">
      <Image src={preview} alt="Aperçu" fill className="object-cover" />
      <button onClick={() => { setPreview(null); onUploaded(''); }}
        className="absolute top-2 right-2 p-1 bg-black/60 rounded-full text-white hover:bg-black/80">
        <X size={16} />
      </button>
    </div>
  );

  return (
    <div {...getRootProps()} className={cn(
      'border-2 border-dashed rounded-2xl p-12 flex flex-col items-center gap-4 cursor-pointer transition-colors',
      isDragActive
        ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/10'
        : 'border-gray-300 dark:border-gray-700 hover:border-brand-400'
    )}>
      <input {...getInputProps()} />
      {loading ? (
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brand-500" />
      ) : (
        <>
          <div className="p-4 bg-brand-100 dark:bg-brand-900/30 rounded-full">
            <Upload className="text-brand-600 dark:text-brand-400" size={28} />
          </div>
          <div className="text-center">
            <p className="font-semibold text-gray-700 dark:text-gray-300">
              {isDragActive ? 'Déposez l\'image ici' : 'Glissez une photo ou cliquez'}
            </p>
            <p className="text-sm text-gray-500 mt-1">JPG, PNG, WEBP · Max 10 Mo</p>
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================
// components/dashboard/StylePicker.tsx
// ============================================================
'use client';
import { STYLE_LABELS } from '@/lib/stability';
import { cn } from '@/lib/utils';

const STYLE_EMOJIS: Record<string, string> = {
  'japandi':          '🎋',
  'industrial-loft':  '🏗️',
  'warm-minimalism':  '🌿',
  'tropical-garden':  '🌴',
  'scandinavian':     '🌲',
  'soft-futurism':    '🚀',
  'solar-boho':       '☀️',
};

interface Props {
  selected: string;
  onChange: (style: string) => void;
}

export default function StylePicker({ selected, onChange }: Props) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {Object.entries(STYLE_LABELS).map(([key, label]) => (
        <button key={key} onClick={() => onChange(key)}
          className={cn(
            'flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all text-sm font-medium',
            selected === key
              ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20 text-brand-700 dark:text-brand-300'
              : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-brand-300'
          )}>
          <span className="text-2xl">{STYLE_EMOJIS[key]}</span>
          {label}
        </button>
      ))}
    </div>
  );
}

// ============================================================
// components/results/BeforeAfterSlider.tsx
// ============================================================
'use client';
import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider';

interface Props {
  beforeUrl: string;
  afterUrl:  string;
}

export default function BeforeAfterSlider({ beforeUrl, afterUrl }: Props) {
  return (
    <div className="rounded-2xl overflow-hidden shadow-lg">
      <ReactCompareSlider
        itemOne={<ReactCompareSliderImage src={beforeUrl} alt="Avant" />}
        itemTwo={<ReactCompareSliderImage src={afterUrl}  alt="Après" />}
        style={{ height: '60vh', width: '100%' }}
      />
    </div>
  );
}

// ============================================================
// components/results/ResultGallery.tsx
// ============================================================
'use client';
import Image from 'next/image';
import { Download } from 'lucide-react';

interface Result { url: string; generated_at: string; }
interface Props  { results: Result[]; originalUrl: string; }

export default function ResultGallery({ results, originalUrl }: Props) {
  const download = async (url: string, filename: string) => {
    const res = await fetch(url);
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {results.map((r, i) => (
        <div key={i} className="relative rounded-2xl overflow-hidden group aspect-video">
          <Image src={r.url} alt={`Résultat ${i + 1}`} fill className="object-cover" />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors" />
          <button
            onClick={() => download(r.url, `visunest-result-${i + 1}.jpg`)}
            className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity
                       p-2 bg-white rounded-full shadow-lg hover:bg-gray-100">
            <Download size={18} className="text-gray-700" />
          </button>
          <span className="absolute top-2 left-2 bg-black/50 text-white text-xs px-2 py-1 rounded-full">
            Variante {i + 1}
          </span>
        </div>
      ))}
    </div>
  );
}

// ============================================================
// components/examples/ExamplesGrid.tsx
// ============================================================
'use client';
import useSWR from 'swr';
import Image from 'next/image';
import { STYLE_LABELS } from '@/lib/stability';

const fetcher = (url: string) => fetch(url).then(r => r.json());

export default function ExamplesGrid() {
  const { data, isLoading } = useSWR('/api/examples', fetcher);

  if (isLoading) return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-700 aspect-video" />
      ))}
    </div>
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {(data?.examples ?? []).map((ex: any) => (
        <div key={ex.id} className="rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-700 group">
          <div className="relative aspect-video">
            <Image src={ex.before_url} alt="Avant" fill className="object-cover group-hover:opacity-0 transition-opacity duration-500" />
            <Image src={ex.after_url}  alt="Après" fill className="object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <div className="absolute top-2 left-2 flex gap-2">
              <span className="bg-black/50 text-white text-xs px-2 py-1 rounded-full">Avant</span>
              <span className="bg-brand-500 text-white text-xs px-2 py-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">Après</span>
            </div>
          </div>
          <div className="p-4">
            <p className="font-semibold text-gray-800 dark:text-gray-200">
              {(STYLE_LABELS as any)[ex.style] ?? ex.style}
            </p>
            <p className="text-sm text-gray-500 capitalize">{ex.room_type}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
