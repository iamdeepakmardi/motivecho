---
name: motivecho-backend-engine
description: >-
  Use this skill when developing, debugging, or reviewing backend workflows, database logic,
  internal worker APIs, AI strategic analysis pipelines, Radar Vault services, or telemetry
  in the Motivecho (Competitor Radar) codebase. Covers Vercel Next.js 15 route handlers,
  Cloudflare Crawler Worker integration, Drizzle ORM schemas, Gemini AI motive analysis,
  and alert dispatchers.
---

# Motivecho Backend Engine & Workflow Architecture

This skill provides complete domain and architectural context for the **Motivecho (Competitor Radar)** backend, data flow, background crawl loop, AI intelligence analysis, and internal service boundaries.

---

## 1. System Architecture & Topology

Motivecho splits responsibilities cleanly between two runtime environments:

```
+-----------------------------------------------------------------------------------+
| VERCEL (https://motivecho.com)                                                   |
| - Next.js 15 App Router (React 19, Server Actions, Route Handlers)               |
| - PostgreSQL (Supabase) via Drizzle ORM (postgres.js client)                      |
| - Google Gemini AI Analysis (@google/genai)                                       |
| - Dodo Payments Billing & Webhook Reconciler                                      |
| - Alert Services (Resend Email, Slack/Discord Webhooks)                           |
| - Radar Vault Intelligence Services & Telemetry                                   |
+-------------------------^-------------------------------^-------------------------+
                          |                               |
    GET /due-pages        |                               | POST /due-pages (HTML/screenshot)
    PATCH /due-pages      |                               | POST /vault (Domain snapshots)
                          v                               v
+-----------------------------------------------------------------------------------+
| CLOUDFLARE WORKERS (motivecho-crawler)                                            |
| - Headless Browser Rendering (Puppeteer on Cloudflare Browser Rendering)          |
| - Screenshot Capture & HTML Sanitization/Extraction                               |
| - Cloudflare Queues: crawl-jobs-queue, diff-ai-queue                              |
| - Hourly Scheduled Cron Worker (0 * * * *)                                        |
+-----------------------------------------------------------------------------------+
```

> [!IMPORTANT]
> **Deployment Guardrail**:
> - **Frontend & API**: Hosted exclusively on **Vercel**.
> - **Background Crawler**: Hosted exclusively on **Cloudflare Workers** in `workers/crawler/`.
> - Never deploy the root Next.js application to Cloudflare.

---

## 2. Core Workflows & Logic

### A. The Hourly Crawl & AI Motive Analysis Pipeline
1. **Cron Trigger**: Every hour (`0 * * * *`), `workers/crawler/` triggers.
2. **Fetch Due Pages**: Worker requests `GET /api/internal/crawler/due-pages` with header `Authorization: Bearer <INTERNAL_API_SECRET>`. Vercel returns pages where `monitoring_jobs.next_scan_at <= NOW()` and `status = 'active'`.
3. **Headless Execution**: Worker uses Cloudflare Browser Rendering Puppeteer to load the page, capture screenshot to R2/storage, and extract clean text/DOM.
4. **Ingestion & Diffing**: Worker sends `POST /api/internal/crawler/due-pages` containing extracted HTML, screenshot URL, and crawl metrics.
5. **Change Detection**: Backend calculates structural and visual diffs using `diff` and `cheerio`.
6. **Gemini AI Strategic Motive Analysis**:
   - When changes exceed the noise threshold, the backend calls Google Gemini (`@google/genai`).
   - Generates:
     - Strategic Motive (`pricing_change`, `feature_launch`, `rebranding`, `messaging_pivot`, `copy_tweak`).
     - Threat Score (`1-100`).
     - Executive Summary & Impact Breakdown.
     - Actionable Sales Counter-Scripts & Battlecard updates.
7. **Persistence & Alerts**:
   - Saves `snapshots`, `diff_analysis`, and updates `competitors.risk_score`.
   - Dispatches Resend email if high-impact (`impact === "high"`).
   - Dispatches Slack/Discord webhook embed card if configured.
8. **Reschedule**: `PATCH /api/internal/crawler/due-pages` updates `monitoring_jobs.next_scan_at` based on the competitor's scan frequency (e.g. hourly, daily, weekly).

---

### B. Radar Vault Domain Intelligence Workflow
Located in [src/lib/services/vault.ts](file:///Users/deepakmardi/dev/competitor-radar/src/lib/services/vault.ts) & [src/app/api/admin/vault/telemetry/route.ts](file:///Users/deepakmardi/dev/competitor-radar/src/app/api/admin/vault/telemetry/route.ts):
- **Domain Registry**: Tracks competitive domains, categories, capture frequencies, and verification badges.
- **Historical Snapshots**: Ingests baseline snapshots, visual change timestamps, and DOM states.
- **Global Timeline**: Synthesizes cross-competitor events (e.g. industry-wide pricing adjustments or AI messaging shifts).
- **Pro Tier Access**: Unlocked via Dodo Payments subscription or one-time license.

---

### C. Dodo Payments Webhook & Subscription Lifecycle
Located in [src/app/api/webhooks/dodo/route.ts](file:///Users/deepakmardi/dev/competitor-radar/src/app/api/webhooks/dodo/route.ts):
- **Signature Verification**: Verified via `standardwebhooks` using raw body text (`await req.text()`) and headers `webhook-id`, `webhook-signature`, `webhook-timestamp`.
- **Events**:
  - `subscription.active` / `payment.succeeded`: Sets `organizations.tier = 'pro'`, records transaction in `billingTransactions`.
  - `subscription.cancelled` / `subscription.expired`: Downgrades `organizations.tier = 'free'`.

---

## 3. Database Schema & Conventions (Drizzle ORM)

All schema definitions reside in [src/lib/db/schema.ts](file:///Users/deepakmardi/dev/competitor-radar/src/lib/db/schema.ts).
- Database client initialized in [src/lib/db/index.ts](file:///Users/deepakmardi/dev/competitor-radar/src/lib/db/index.ts) using `postgres` (postgres.js) with connection pooling.
- Tables follow `snake_case` in SQL and `camelCase` in TypeScript:
  - `organizations`: Multi-tenant orgs, tiers, Dodo subscription identifiers.
  - `users`: User profiles, org memberships, role-based access.
  - `competitors`: Tracked competitor domains, baseline threat score, tags.
  - `pages`: Individual URLs monitored per competitor.
  - `monitoring_jobs`: Scan frequency, `next_scan_at`, status, error counters.
  - `snapshots`: Stored HTML content, visual screenshot URLs, checksum hashes.
  - `diff_analysis`: Gemini AI motive evaluations, diff metrics, counter-scripts.
  - `vault_domains` & `vault_snapshots`: Radar Vault historical archive.
  - `billing_transactions`: Ledger of Dodo Payments events.

---

## 4. Internal API Guard & Security Standard

Every `/api/internal/*` route must enforce:
```typescript
const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET || "";

export function isAuthorized(request: Request): boolean {
  if (process.env.NODE_ENV === "production" && !INTERNAL_API_SECRET) return false;
  if (!INTERNAL_API_SECRET) return process.env.NODE_ENV !== "production";
  
  const authHeader = request.headers.get("Authorization");
  const xSecret = request.headers.get("x-internal-secret");
  return (
    authHeader === `Bearer ${INTERNAL_API_SECRET}` ||
    xSecret === INTERNAL_API_SECRET
  );
}
```

---

## 5. References & Related Skills

- [API Standards & Billing Details Reference](./references/api_standards_and_billing.md)
- Use `drizzle-best-practices` for query building, schema migrations, and batch operations.
- Use `supabase-postgres-best-practices` for index tuning, RLS, and connection pool sizing.
- Use `fullstack-guardian` for layered security, input validation, and end-to-end data flows.
- Use `api-designer` for public route conventions and pagination schemas.
- Use `nextjs-developer` for App Router streaming, Server Actions, and Vercel optimization.
- Use `cloudflare-developer` for Worker bindings, Cloudflare Queues, and Puppeteer limits.
- Use `dodopayments` for checkout session creation and customer portal links.
