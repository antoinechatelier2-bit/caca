// ============================================================
// lib/supabase.ts
// ============================================================
import { createClient } from '@supabase/supabase-js';

const supabaseUrl  = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseService = process.env.SUPABASE_SERVICE_ROLE_KEY!;

/** Client public (browser) */
export const supabase = createClient(supabaseUrl, supabaseAnon);

/** Client admin (server-side only, bypass RLS) */
export const supabaseAdmin = createClient(supabaseUrl, supabaseService);

// ============================================================
// lib/stripe.ts
// ============================================================
import Stripe from 'stripe';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-04-10',
});

/** Packs disponibles */
export const CREDIT_PACKS = [
  {
    id:       '5',
    label:    'Starter',
    credits:  5,
    price:    4.90,
    priceId:  process.env.STRIPE_PRICE_5_CREDITS!,
    popular:  false,
  },
  {
    id:       '15',
    label:    'Standard',
    credits:  15,
    price:    11.90,
    priceId:  process.env.STRIPE_PRICE_15_CREDITS!,
    popular:  true,
  },
  {
    id:       '50',
    label:    'Pro',
    credits:  50,
    price:    34.90,
    priceId:  process.env.STRIPE_PRICE_50_CREDITS!,
    popular:  false,
  },
] as const;

// ============================================================
// lib/stability.ts  (Stability AI image-to-image)
// ============================================================
import FormData from 'form-data';

export type VisuStyle =
  | 'japandi'
  | 'industrial-loft'
  | 'warm-minimalism'
  | 'tropical-garden'
  | 'scandinavian'
  | 'soft-futurism'
  | 'solar-boho';

/** Mapping style → prompt IA */
export const STYLE_PROMPTS: Record<VisuStyle, string> = {
  'japandi':           'minimalist japandi interior design, neutral tones, natural wood, zen atmosphere, wabi-sabi, photorealistic',
  'industrial-loft':   'industrial loft style interior, exposed brick wall, metal beams, Edison bulbs, dark tones, photorealistic',
  'warm-minimalism':   'warm minimalist interior design, soft beige walls, cozy textures, clean lines, natural light, photorealistic',
  'tropical-garden':   'tropical garden style interior, lush green tropical plants, exotic flowers, rattan furniture, photorealistic',
  'scandinavian':      'scandinavian nature interior design, light birch wood, hygge atmosphere, functional simple design, photorealistic',
  'soft-futurism':     'soft futuristic interior design, curved white furniture, pastel tones, ambient smart lighting, photorealistic',
  'solar-boho':        'bohemian solar style interior, warm terracotta, macramé, rattan, colorful eclectic decor, photorealistic',
};

export const STYLE_LABELS: Record<VisuStyle, string> = {
  'japandi':           'Japandi',
  'industrial-loft':   'Loft industriel',
  'warm-minimalism':   'Minimalisme chaleureux',
  'tropical-garden':   'Jardin tropical',
  'scandinavian':      'Scandinave nature',
  'soft-futurism':     'Futurisme doux',
  'solar-boho':        'Boho solaire',
};

/**
 * Génère une image transformée via Stability AI stable-image/edit
 * @param imageBuffer  Buffer de l'image originale
 * @param style        Style sélectionné
 * @returns            Buffer de l'image générée (PNG)
 */
export async function generateTransformation(
  imageBuffer: Buffer,
  style: VisuStyle
): Promise<Buffer> {
  const prompt = STYLE_PROMPTS[style];

  const form = new FormData();
  form.append('image',          imageBuffer, { filename: 'room.jpg', contentType: 'image/jpeg' });
  form.append('prompt',         prompt);
  form.append('negative_prompt','ugly, blurry, distorted, unrealistic, low quality, watermark');
  form.append('output_format',  'jpeg');
  form.append('strength',       '0.75'); // 0 = conserve l'original, 1 = totalement régénéré

  const res = await fetch(
    'https://api.stability.ai/v2beta/stable-image/edit/structure',
    {
      method:  'POST',
      headers: {
        Authorization: `Bearer ${process.env.STABILITY_API_KEY}`,
        Accept:        'image/*',
        ...form.getHeaders(),
      },
      body: form.getBuffer(),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Stability AI error ${res.status}: ${err}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

// ============================================================
// lib/resend.ts
// ============================================================
import { Resend } from 'resend';

export const resend = new Resend(process.env.RESEND_API_KEY);

/** Email de bienvenue / vérification */
export async function sendVerificationEmail(
  email: string,
  name: string,
  token: string
) {
  const verifyUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/verify-email?token=${token}`;

  await resend.emails.send({
    from:    process.env.RESEND_FROM_EMAIL!,
    to:      email,
    subject: '✨ Bienvenue sur VisuNest – Vérifiez votre email',
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto;padding:32px">
        <h1 style="color:#16a34a">Bonjour ${name} 👋</h1>
        <p>Merci de rejoindre <strong>VisuNest</strong> – l'IA qui transforme vos pièces.</p>
        <p>Cliquez sur le bouton ci-dessous pour activer votre compte :</p>
        <a href="${verifyUrl}"
           style="display:inline-block;background:#16a34a;color:#fff;padding:12px 24px;
                  border-radius:8px;text-decoration:none;font-weight:600;margin:16px 0">
          Vérifier mon email
        </a>
        <p style="color:#6b7280;font-size:14px">Ce lien expire dans 24h.</p>
      </div>
    `,
  });
}

/** Email de confirmation d'achat de crédits */
export async function sendCreditsPurchaseEmail(
  email: string,
  name: string,
  credits: number,
  amount: number
) {
  await resend.emails.send({
    from:    process.env.RESEND_FROM_EMAIL!,
    to:      email,
    subject: `💳 VisuNest – ${credits} crédits ajoutés à votre compte`,
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto;padding:32px">
        <h1 style="color:#16a34a">Paiement confirmé ✅</h1>
        <p>Bonjour ${name},</p>
        <p><strong>${credits} crédits</strong> ont été ajoutés à votre compte VisuNest.</p>
        <p>Montant débité : <strong>${(amount / 100).toFixed(2)} €</strong></p>
        <a href="${process.env.NEXT_PUBLIC_APP_URL}/dashboard"
           style="display:inline-block;background:#16a34a;color:#fff;padding:12px 24px;
                  border-radius:8px;text-decoration:none;font-weight:600;margin:16px 0">
          Commencer à transformer
        </a>
      </div>
    `,
  });
}

// ============================================================
// lib/utils.ts
// ============================================================
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Fusion de classes Tailwind */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Génère un token aléatoire (vérification email, etc.) */
export function generateToken(length = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

/** Formate un prix en euros */
export function formatPrice(cents: number): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
    .format(cents / 100);
}

/** Vérifie qu'un fichier est une image valide */
export function isValidImageType(mimeType: string): boolean {
  return ['image/jpeg', 'image/png', 'image/webp'].includes(mimeType);
}

/** Taille max upload : 10 Mo */
export const MAX_FILE_SIZE = 10 * 1024 * 1024;
