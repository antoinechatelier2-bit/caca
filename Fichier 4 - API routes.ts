// ============================================================
// app/api/auth/[...nextauth]/route.ts
// ============================================================
import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/supabase';

const handler = NextAuth({
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email:    { label: 'Email',        type: 'email' },
        password: { label: 'Mot de passe', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const { data: user } = await supabaseAdmin
          .from('users')
          .select('*')
          .eq('email', credentials.email)
          .single();

        if (!user) return null;
        if (!user.email_verified) throw new Error('EMAIL_NOT_VERIFIED');

        const valid = await bcrypt.compare(credentials.password, user.password_hash);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
  session: { strategy: 'jwt' },
  callbacks: {
    async jwt({ token, user }) {
      if (user) { token.id = user.id; token.role = (user as any).role; }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id   = token.id;
        (session.user as any).role = token.role;
      }
      return session;
    },
  },
  pages: { signIn: '/login', error: '/login' },
});

export { handler as GET, handler as POST };

// ============================================================
// app/api/auth/register/route.ts
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/supabase';
import { sendVerificationEmail } from '@/lib/resend';
import { generateToken } from '@/lib/utils';
import { z } from 'zod';

const schema = z.object({
  email:    z.string().email(),
  password: z.string().min(8, 'Minimum 8 caractères'),
  name:     z.string().min(2),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password, name } = schema.parse(body);

    // Vérifier si email déjà utilisé
    const { data: existing } = await supabaseAdmin
      .from('users').select('id').eq('email', email).single();
    if (existing) return NextResponse.json({ error: 'Email déjà utilisé' }, { status: 409 });

    const hash  = await bcrypt.hash(password, 12);
    const token = generateToken();

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .insert({ email, password_hash: hash, name, credits: 0,
                verification_token: token })
      .select('id').single();

    if (error) throw error;

    await sendVerificationEmail(email, name, token);

    return NextResponse.json({ message: 'Compte créé. Vérifiez votre email.', userId: user.id }, { status: 201 });
  } catch (e: any) {
    if (e.name === 'ZodError') return NextResponse.json({ error: e.errors }, { status: 400 });
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// ============================================================
// app/api/auth/verify-email/route.ts
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token');
  if (!token) return NextResponse.redirect('/login?error=invalid_token');

  const { data, error } = await supabaseAdmin
    .from('users')
    .update({ email_verified: true, verification_token: null })
    .eq('verification_token', token)
    .select('id').single();

  if (error || !data) return NextResponse.redirect('/login?error=invalid_token');
  return NextResponse.redirect('/login?verified=1');
}

// ============================================================
// app/api/user/profile/route.ts
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  const session = await getServerSession();
  if (!session?.user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

  const { data } = await supabaseAdmin
    .from('users')
    .select('id, email, name, credits, role, created_at')
    .eq('id', (session.user as any).id)
    .single();

  return NextResponse.json(data);
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession();
  if (!session?.user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

  const { name } = await req.json();
  await supabaseAdmin.from('users').update({ name }).eq('id', (session.user as any).id);
  return NextResponse.json({ message: 'Profil mis à jour' });
}

// ============================================================
// app/api/user/credits/route.ts
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  const session = await getServerSession();
  if (!session?.user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

  const { data } = await supabaseAdmin
    .from('users').select('credits').eq('id', (session.user as any).id).single();
  return NextResponse.json({ credits: data?.credits ?? 0 });
}

// ============================================================
// app/api/upload/route.ts
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { supabaseAdmin } from '@/lib/supabase';
import sharp from 'sharp';
import { isValidImageType, MAX_FILE_SIZE } from '@/lib/utils';
import { v4 as uuid } from 'uuid';

export async function POST(req: NextRequest) {
  const session = await getServerSession();
  if (!session?.user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

  const formData = await req.formData();
  const file = formData.get('file') as File | null;
  if (!file) return NextResponse.json({ error: 'Aucun fichier' }, { status: 400 });
  if (!isValidImageType(file.type)) return NextResponse.json({ error: 'Format non supporté (jpg, png, webp)' }, { status: 400 });
  if (file.size > MAX_FILE_SIZE) return NextResponse.json({ error: 'Fichier trop grand (max 10MB)' }, { status: 413 });

  const buffer = Buffer.from(await file.arrayBuffer());

  // Compression + redimensionnement max 2048px
  const optimized = await sharp(buffer)
    .resize(2048, 2048, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();

  const filename = `${(session.user as any).id}/${uuid()}.jpg`;
  const { error } = await supabaseAdmin.storage
    .from('uploads')
    .upload(filename, optimized, { contentType: 'image/jpeg', upsert: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: { publicUrl } } = supabaseAdmin.storage.from('uploads').getPublicUrl(filename);
  return NextResponse.json({ url: publicUrl });
}

// ============================================================
// app/api/transformations/create/route.ts
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { supabaseAdmin } from '@/lib/supabase';
import { generateTransformation, STYLE_PROMPTS, VisuStyle } from '@/lib/stability';
import { v4 as uuid } from 'uuid';
import { z } from 'zod';

const schema = z.object({
  imageUrl: z.string().url(),
  style:    z.enum(Object.keys(STYLE_PROMPTS) as [VisuStyle, ...VisuStyle[]]),
  count:    z.number().int().min(1).max(3).default(1),
});

export async function POST(req: NextRequest) {
  const session = await getServerSession();
  if (!session?.user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

  const userId = (session.user as any).id;
  const body = schema.parse(await req.json());
  const { imageUrl, style, count } = body;

  // Vérifier crédits
  const { data: user } = await supabaseAdmin
    .from('users').select('credits').eq('id', userId).single();
  if (!user || user.credits < count)
    return NextResponse.json({ error: 'Crédits insuffisants' }, { status: 402 });

  // Créer l'entrée transformation (status: processing)
  const { data: transfo } = await supabaseAdmin
    .from('transformations')
    .insert({ user_id: userId, original_image_url: imageUrl, style,
              status: 'processing', credits_used: count, prompt_used: STYLE_PROMPTS[style] })
    .select('id').single();

  if (!transfo) return NextResponse.json({ error: 'Erreur création' }, { status: 500 });

  // Déduire les crédits immédiatement
  await supabaseAdmin.from('users')
    .update({ credits: user.credits - count }).eq('id', userId);

  // Lancer les générations en arrière-plan
  (async () => {
    try {
      const imgRes  = await fetch(imageUrl);
      const imgBuf  = Buffer.from(await imgRes.arrayBuffer());
      const results: { url: string; generated_at: string }[] = [];

      for (let i = 0; i < count; i++) {
        const resultBuf = await generateTransformation(imgBuf, style as VisuStyle);
        const filename  = `${userId}/${transfo.id}/${uuid()}.jpg`;
        await supabaseAdmin.storage.from('results').upload(filename, resultBuf, { contentType: 'image/jpeg' });
        const { data: { publicUrl } } = supabaseAdmin.storage.from('results').getPublicUrl(filename);
        results.push({ url: publicUrl, generated_at: new Date().toISOString() });
      }

      await supabaseAdmin.from('transformations').update({
        status: 'done', results, completed_at: new Date().toISOString(),
      }).eq('id', transfo.id);
    } catch (err: any) {
      await supabaseAdmin.from('transformations').update({
        status: 'failed', error_message: err.message,
      }).eq('id', transfo.id);
      // Rembourser les crédits en cas d'échec
      await supabaseAdmin.rpc('increment_credits', { uid: userId, amount: count });
    }
  })();

  return NextResponse.json({
    transformationId:  transfo.id,
    status:            'processing',
    creditsDeducted:   count,
    creditsRemaining:  user.credits - count,
  }, { status: 202 });
}

// ============================================================
// app/api/transformations/[id]/route.ts
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession();
  if (!session?.user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

  const { data } = await supabaseAdmin
    .from('transformations')
    .select('*')
    .eq('id', params.id)
    .eq('user_id', (session.user as any).id)
    .single();

  if (!data) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  return NextResponse.json(data);
}

// ============================================================
// app/api/transformations/history/route.ts
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  const session = await getServerSession();
  if (!session?.user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

  const page     = Number(req.nextUrl.searchParams.get('page') ?? 1);
  const pageSize = 10;
  const from     = (page - 1) * pageSize;

  const { data, count } = await supabaseAdmin
    .from('transformations')
    .select('*', { count: 'exact' })
    .eq('user_id', (session.user as any).id)
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1);

  return NextResponse.json({ transformations: data, total: count, page, pageSize });
}

// ============================================================
// app/api/stripe/checkout/route.ts
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { stripe, CREDIT_PACKS } from '@/lib/stripe';

export async function POST(req: NextRequest) {
  const session = await getServerSession();
  if (!session?.user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

  const { pack } = await req.json();
  const found = CREDIT_PACKS.find(p => p.id === pack);
  if (!found) return NextResponse.json({ error: 'Pack invalide' }, { status: 400 });

  const checkoutSession = await stripe.checkout.sessions.create({
    mode:               'payment',
    payment_method_types: ['card'],
    line_items: [{ price: found.priceId, quantity: 1 }],
    metadata: {
      userId:  (session.user as any).id,
      credits: found.credits.toString(),
      email:   session.user.email ?? '',
    },
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/buy-credits?success=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url:  `${process.env.NEXT_PUBLIC_APP_URL}/buy-credits?canceled=1`,
  });

  return NextResponse.json({ checkoutUrl: checkoutSession.url });
}

// ============================================================
// app/api/stripe/webhook/route.ts
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { supabaseAdmin } from '@/lib/supabase';
import { sendCreditsPurchaseEmail } from '@/lib/resend';

export const config = { api: { bodyParser: false } };

export async function POST(req: NextRequest) {
  const sig  = req.headers.get('stripe-signature')!;
  const body = await req.text();

  let event: any;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (e: any) {
    return NextResponse.json({ error: `Webhook Error: ${e.message}` }, { status: 400 });
  }

  if (event.type === 'checkout.session.completed') {
    const sess    = event.data.object;
    const userId  = sess.metadata.userId;
    const credits = parseInt(sess.metadata.credits);
    const email   = sess.metadata.email;
    const amount  = sess.amount_total;

    // Incrémenter les crédits
    const { data: user } = await supabaseAdmin
      .from('users').select('credits, name').eq('id', userId).single();
    await supabaseAdmin.from('users')
      .update({ credits: (user?.credits ?? 0) + credits }).eq('id', userId);

    // Enregistrer l'achat
    await supabaseAdmin.from('purchases').insert({
      user_id:            userId,
      stripe_session_id:  sess.id,
      stripe_payment_intent: sess.payment_intent,
      credits_bought:     credits,
      amount_paid:        amount,
      status:             'completed',
    });

    // Email de confirmation
    await sendCreditsPurchaseEmail(email, user?.name ?? 'Utilisateur', credits, amount);
  }

  return NextResponse.json({ received: true });
}

// ============================================================
// app/api/examples/route.ts
// ============================================================
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
  const { data } = await supabaseAdmin
    .from('examples')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: false });
  return NextResponse.json({ examples: data ?? [] });
}

// ============================================================
// app/api/admin/stats/route.ts
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { supabaseAdmin } from '@/lib/supabase';

async function requireAdmin(req: NextRequest) {
  const session = await getServerSession();
  if (!session || (session.user as any).role !== 'admin')
    throw new Error('UNAUTHORIZED');
  return session;
}

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);
    const [users, transfo, revenue] = await Promise.all([
      supabaseAdmin.from('users').select('id', { count: 'exact', head: true }),
      supabaseAdmin.from('transformations').select('id', { count: 'exact', head: true }),
      supabaseAdmin.from('purchases').select('amount_paid').eq('status', 'completed'),
    ]);
    const totalRevenue = (revenue.data ?? []).reduce((s, p) => s + p.amount_paid, 0);
    return NextResponse.json({
      totalUsers:            users.count,
      totalTransformations:  transfo.count,
      totalRevenue:          totalRevenue / 100,
    });
  } catch {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 });
  }
}
