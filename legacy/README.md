# Motivecho

Automated competitive intelligence SaaS — monitors competitor websites, detects changes with AI analysis, and delivers alerts, reports, and a global Radar Vault timeline.

## Tech Stack

- **Frontend:** Next.js 15, React 19, Tailwind CSS 4, shadcn/ui
- **Backend:** Next.js API Routes, Drizzle ORM, PostgreSQL
- **AI:** Google Gemini 2.0 Flash
- **Email:** Resend
- **Storage:** Supabase Storage
- **App Hosting:** Vercel (Next.js App Router, Server Actions, API routes)
- **Crawler Worker:** Cloudflare Workers with Browser Rendering (Puppeteer) + Queues

## Prerequisites

- Node.js 20+
- PostgreSQL database (Supabase, Neon, or local)
- Resend API key (for emails)
- Google Gemini API key (for AI analysis)
- Supabase project (for screenshot/snapshot storage)

## Quick Start

```bash
# 1. Clone and install
git clone <repo-url>
cd motivecho
npm install

# 2. Configure environment
cp .env.example .env.local
# Edit .env.local with your values (see Environment Variables below)

# 3. Push database schema
npm run db:push

# 4. Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

| Variable | Required (Prod) | Description |
|----------|----------------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `SESSION_SECRET` | Yes | Min 32-char random string for JWT signing |
| `INTERNAL_API_SECRET` | Yes | Secret for crawler worker → API auth |
| `CRON_SECRET` | Yes | Secret for cron endpoint auth |
| `GEMINI_API_KEY` | Yes | Google Gemini API key |
| `RESEND_API_KEY` | Yes | Resend email API key |
| `RESEND_FROM_EMAIL` | Yes | Sender email address |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key |
| `NEXT_PUBLIC_APP_URL` | Yes | Public app URL (e.g. https://motivecho.com) |
| `ADMIN_RESET_KEY` | No | Dev-only DB reset key (min 32 chars) |

See `.env.example` for the full list.

## Database Migrations

```bash
# Generate migration from schema changes
npm run db:generate

# Apply schema to database
npm run db:push

# Apply SQL migrations manually
psql $DATABASE_URL -f drizzle/0001_production_hardening.sql
```

## Deployment

### Main App

**Option A: Cloudflare Workers (OpenNext)**
```bash
# Build with OpenNext and deploy to Cloudflare
npm run deploy

# Or step-by-step
npm run build:cf
npx wrangler deploy
```

**Option B: Vercel / Standard Node**
```bash
# Build and run locally or push to Vercel git integration
npm run build
npm run start
```

### Crawler Worker (Cloudflare)

```bash
# Deploy the standalone crawler worker
npm run deploy:crawler

# Deploy both Main App (Cloudflare) and Crawler Worker
npm run deploy:all
```

### Post-Deploy Checklist

1. Set all secrets in Cloudflare dashboard (Wrangler secrets)
2. Run database migrations
3. Verify `/api/health` returns `healthy`
4. Confirm cron triggers are active in Cloudflare dashboard
5. Test signup → email verification → onboarding flow

## Cron Jobs

| Schedule | Endpoint | Purpose |
|----------|----------|---------|
| Every hour | `/api/cron/sync` | Process due monitoring jobs |
| Monday 8:00 UTC | `/api/cron/weekly-digest` | Send weekly digest emails |

Cron endpoints require `Authorization: Bearer $CRON_SECRET` header.

## Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Type check
npx tsc --noEmit

# Lint
npm run lint
```

## Project Structure

```
src/
├── app/                  # Next.js App Router pages + API routes
│   ├── (marketing)/      # Public marketing pages
│   ├── (auth)/           # Login, signup, onboarding
│   ├── app/              # Authenticated user dashboard
│   ├── admin/            # Admin panel (subdomain-routed)
│   └── api/              # REST API endpoints
├── components/           # React components
├── lib/
│   ├── auth/             # Session, password hashing
│   ├── db/               # Drizzle schema + client
│   ├── services/         # Business logic layer
│   └── security/         # Rate limiting, URL validation
workers/
└── crawler/              # Cloudflare crawler worker
drizzle/                  # Database migrations
```

## Security

- All API routes require authentication (session cookie or Bearer token)
- Multi-tenant data isolation enforced at service layer via `orgId`
- Rate limiting on auth, contact, and expensive operations
- SSRF protection on domain/URL inputs
- CSP, X-Frame-Options, and other security headers
- Email verification required in production
- `/api/reset` disabled in production

## License

Private — All rights reserved.
