# VisuNest 🏠✨
> Application web de transformation de pièces par IA (interior design AI)

---

## Table des matières
1. [Stack technique](#stack)
2. [Architecture du projet](#architecture)
3. [Installation locale](#installation)
4. [Variables d'environnement](#env)
5. [Schéma base de données](#schema)
6. [Endpoints API](#api)
7. [Déploiement](#deploy)

---

## Stack technique <a name="stack"></a>

| Couche | Technologie |
|---|---|
| Frontend | Next.js 14 (App Router), Tailwind CSS, shadcn/ui |
| Backend | Next.js API Routes (Node.js) |
| Auth | NextAuth.js (credentials) |
| Base de données | Supabase (PostgreSQL) |
| Stockage images | Supabase Storage |
| Paiement | Stripe Checkout + Webhooks |
| IA génération | Stability AI (img2img) |
| Email | Resend |
| Déploiement | Vercel + Supabase |

---

## Architecture du projet <a name="architecture"></a>

```
visunest/
├── app/                          # Next.js App Router
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── (dashboard)/
│   │   ├── dashboard/page.tsx
│   │   ├── results/[id]/page.tsx
│   │   ├── history/page.tsx
│   │   ├── profile/page.tsx
│   │   └── buy-credits/page.tsx
│   ├── (public)/
│   │   ├── page.tsx              # Landing page
│   │   └── examples/page.tsx
│   ├── admin/
│   │   └── page.tsx
│   └── api/
│       ├── auth/[...nextauth]/route.ts
│       ├── user/
│       │   ├── profile/route.ts
│       │   └── credits/route.ts
│       ├── transformations/
│       │   ├── create/route.ts
│       │   ├── [id]/route.ts
│       │   └── history/route.ts
│       ├── stripe/
│       │   ├── checkout/route.ts
│       │   └── webhook/route.ts
│       ├── upload/route.ts
│       └── admin/
│           └── stats/route.ts
├── components/
│   ├── ui/                       # shadcn components
│   ├── layout/
│   │   ├── Sidebar.tsx
│   │   ├── Header.tsx
│   │   └── ThemeToggle.tsx
│   ├── auth/
│   │   ├── LoginForm.tsx
│   │   └── RegisterForm.tsx
│   ├── dashboard/
│   │   ├── UploadZone.tsx
│   │   ├── StylePicker.tsx
│   │   ├── GenerateButton.tsx
│   │   └── CreditsBadge.tsx
│   ├── results/
│   │   ├── BeforeAfterSlider.tsx
│   │   └── ResultGallery.tsx
│   └── examples/
│       └── ExamplesGrid.tsx
├── lib/
│   ├── supabase.ts
│   ├── stripe.ts
│   ├── stability.ts
│   ├── resend.ts
│   └── utils.ts
├── hooks/
│   ├── useCredits.ts
│   └── useTransformations.ts
├── types/
│   └── index.ts
├── prisma/ (optionnel si Supabase ORM)
├── .env.example
├── next.config.js
├── tailwind.config.ts
└── package.json
```

---

## Installation locale <a name="installation"></a>

### Prérequis
- Node.js 18+
- Compte Supabase (gratuit)
- Compte Stripe (mode test)
- Clé API Stability AI
- Compte Resend (emails)

### Étapes

```bash
# 1. Cloner le projet
git clone https://github.com/votre-repo/visunest.git
cd visunest

# 2. Installer les dépendances
npm install

# 3. Configurer les variables d'environnement
cp .env.example .env.local
# Remplir .env.local avec vos clés

# 4. Initialiser la base de données Supabase
# → Copier le contenu de supabase/schema.sql dans l'éditeur SQL Supabase

# 5. Lancer en développement
npm run dev

# L'app tourne sur http://localhost:3000
```

---

## Variables d'environnement <a name="env"></a>

```env
# .env.example

# App
NEXTAUTH_SECRET=your_nextauth_secret_32chars
NEXTAUTH_URL=http://localhost:3000

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Stripe
STRIPE_SECRET_KEY=sk_test_xxx
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx

# Packs crédits (Price IDs Stripe)
STRIPE_PRICE_5_CREDITS=price_xxx
STRIPE_PRICE_15_CREDITS=price_xxx
STRIPE_PRICE_50_CREDITS=price_xxx

# Stability AI
STABILITY_API_KEY=sk-xxx

# Resend (emails)
RESEND_API_KEY=re_xxx
RESEND_FROM_EMAIL=hello@visunest.app

# URL publique
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Schéma base de données <a name="schema"></a>

```sql
-- supabase/schema.sql

-- Extension UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Table users
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT,
  credits INT DEFAULT 0,
  role TEXT DEFAULT 'user', -- 'user' | 'admin'
  email_verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table purchases (historique achats crédits)
CREATE TABLE purchases (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  stripe_session_id TEXT UNIQUE,
  stripe_payment_intent TEXT,
  credits_bought INT NOT NULL,
  amount_paid INT NOT NULL, -- en centimes
  currency TEXT DEFAULT 'eur',
  status TEXT DEFAULT 'pending', -- 'pending' | 'completed' | 'failed'
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table transformations
CREATE TABLE transformations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  original_image_url TEXT NOT NULL,
  style TEXT NOT NULL,
  status TEXT DEFAULT 'pending', -- 'pending' | 'processing' | 'done' | 'failed'
  credits_used INT DEFAULT 1,
  results JSONB DEFAULT '[]', -- [{url, generated_at}]
  prompt_used TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- Table examples (pré-générées, publiques)
CREATE TABLE examples (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  style TEXT NOT NULL,
  before_url TEXT NOT NULL,
  after_url TEXT NOT NULL,
  room_type TEXT, -- 'salon', 'chambre', 'jardin'...
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table logs
CREATE TABLE logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  action TEXT NOT NULL,
  metadata JSONB,
  ip TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_transformations_user ON transformations(user_id);
CREATE INDEX idx_purchases_user ON purchases(user_id);
CREATE INDEX idx_logs_user ON logs(user_id);

-- RLS (Row Level Security)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE transformations ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users see own data" ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users see own transformations" ON transformations FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users see own purchases" ON purchases FOR SELECT USING (auth.uid() = user_id);
```

---

## Endpoints API <a name="api"></a>

### 🔐 Auth

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Créer un compte |
| POST | `/api/auth/[...nextauth]` | Login / Session NextAuth |
| GET | `/api/auth/verify-email?token=` | Vérifier l'email |

**POST /api/auth/register**
```json
// Body
{ "email": "user@example.com", "password": "motdepasse", "name": "Alice" }

// Response 201
{ "message": "Compte créé. Vérifiez votre email.", "userId": "uuid" }
```

---

### 👤 Utilisateur

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/api/user/profile` | Profil + crédits |
| PATCH | `/api/user/profile` | Modifier nom |
| GET | `/api/user/credits` | Nombre de crédits |

**GET /api/user/profile** *(authentifié)*
```json
// Response 200
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "Alice",
  "credits": 12,
  "createdAt": "2025-01-01T00:00:00Z"
}
```

---

### 🖼️ Upload

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/upload` | Upload image vers Supabase Storage |

**POST /api/upload** *(multipart/form-data)*
```json
// Body: FormData { file: File }

// Response 200
{ "url": "https://xxx.supabase.co/storage/v1/object/public/uploads/uuid.jpg" }

// Erreurs possibles
// 400: Format non supporté (acceptés: jpg, png, webp)
// 413: Fichier trop grand (max 10MB)
```

---

### 🎨 Transformations

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/transformations/create` | Lancer une transformation |
| GET | `/api/transformations/history` | Historique utilisateur |
| GET | `/api/transformations/[id]` | Détails d'une transformation |

**POST /api/transformations/create** *(authentifié)*
```json
// Body
{
  "imageUrl": "https://...",
  "style": "japandi",
  "count": 2  // 1, 2 ou 3 générations
}

// Response 202
{
  "transformationId": "uuid",
  "status": "processing",
  "creditsDeducted": 2,
  "creditsRemaining": 10
}

// Erreurs
// 402: Crédits insuffisants
// 400: Style invalide
```

**GET /api/transformations/[id]**
```json
// Response 200
{
  "id": "uuid",
  "status": "done",
  "style": "japandi",
  "originalImageUrl": "https://...",
  "results": [
    { "url": "https://...", "generatedAt": "2025-01-01T00:00:00Z" }
  ],
  "creditsUsed": 2,
  "createdAt": "2025-01-01T00:00:00Z"
}
```

**GET /api/transformations/history**
```json
// Response 200
{
  "transformations": [...],
  "total": 42,
  "page": 1,
  "pageSize": 10
}
```

---

### 💳 Paiement Stripe

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/stripe/checkout` | Créer session Stripe |
| POST | `/api/stripe/webhook` | Webhook Stripe (secret) |

**POST /api/stripe/checkout** *(authentifié)*
```json
// Body
{ "pack": "15" }  // "5" | "15" | "50"

// Response 200
{ "checkoutUrl": "https://checkout.stripe.com/..." }
```

**POST /api/stripe/webhook** *(Stripe signature)*
```
// Événements traités:
// - checkout.session.completed → créditer l'utilisateur
// - payment_intent.payment_failed → log erreur
```

---

### 🖼️ Exemples publics

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/api/examples` | Liste des exemples pré-générés |

**GET /api/examples**
```json
// Response 200
{
  "examples": [
    {
      "id": "uuid",
      "style": "Japandi",
      "roomType": "salon",
      "beforeUrl": "https://...",
      "afterUrl": "https://..."
    }
  ]
}
```

---

### 🛡️ Admin

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/api/admin/stats` | Stats globales |
| GET | `/api/admin/users` | Liste utilisateurs |
| PATCH | `/api/admin/users/[id]/credits` | Modifier crédits |

**GET /api/admin/stats** *(admin seulement)*
```json
// Response 200
{
  "totalUsers": 152,
  "totalTransformations": 1840,
  "totalRevenue": 3250.00,
  "creditsInCirculation": 420,
  "transformationsToday": 38
}
```

---

## Déploiement <a name="deploy"></a>

### Vercel (Frontend + API)
```bash
# Installer Vercel CLI
npm i -g vercel

# Déployer
vercel deploy

# Ajouter toutes les variables d'environnement dans
# Vercel Dashboard → Settings → Environment Variables
```

### Supabase
1. Créer un projet sur supabase.com
2. Exécuter `supabase/schema.sql` dans l'éditeur SQL
3. Créer un bucket Storage nommé `uploads` (public)
4. Créer un bucket `results` (public)
5. Copier les clés dans `.env.local`

### Stripe
```bash
# Créer les produits dans le dashboard Stripe
# ou via CLI:
stripe products create --name="5 crédits VisuNest"
stripe prices create --unit-amount=490 --currency=eur --product=prod_xxx

# Écouter les webhooks en local
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

### Stability AI
- Créer un compte sur platform.stability.ai
- Générer une clé API
- Endpoint utilisé : `POST https://api.stability.ai/v2beta/stable-image/edit/inpaint`

---

## Styles disponibles

| Clé | Nom affiché | Prompt IA |
|---|---|---|
| `japandi` | Japandi | minimalist japandi interior, neutral tones, natural wood, zen atmosphere |
| `industrial-loft` | Loft industriel | industrial loft style, exposed brick, metal beams, Edison bulbs |
| `warm-minimalism` | Minimalisme chaleureux | warm minimalist interior, soft beige, cozy textures, clean lines |
| `tropical-garden` | Jardin tropical | tropical garden style, lush green plants, exotic flowers, natural light |
| `scandinavian` | Scandinave nature | scandinavian nature interior, light wood, hygge, functional design |
| `soft-futurism` | Futurisme doux | soft futuristic interior, curved furniture, pastel tones, ambient lighting |
| `solar-boho` | Boho solaire | boho solar style, warm colors, macramé, rattan, eclectic decor |

---

## Packs crédits

| Pack | Crédits | Prix |
|---|---|---|
| Starter | 5 crédits | 4,90 € |
| Standard | 15 crédits | 11,90 € |
| Pro | 50 crédits | 34,90 € |

*1 crédit = 1 transformation générée*

---

## Licence
MIT — Projet VisuNest
