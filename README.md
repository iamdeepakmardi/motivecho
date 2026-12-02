# Motivecho — Zero-Effort, Git-to-Customer Product Changelog

Automated **Product Changelog & Release Notes** SaaS for B2B SaaS teams. Connect GitHub, turn merged PRs into customer-facing release notes and internal Sales/CS Slack digests, and publish to a hosted changelog (`updates.yourdomain.com`) with one click.

## Core Features

- **GitHub Webhook Ingestion (`/api/webhooks/github`):** Verifies `X-Hub-Signature-256`, ingests merged PRs (title + description + commits), and filters out internal `chore/ci/test/refactor` noise.
- **Dual-Output AI Translation (`src/lib/ai/changelog.ts`):**
  - **Customer-Facing Entry:** Clean, benefit-driven release note (`feature` | `improvement` | `fix`).
  - **Internal Slack GTM Digest (`src/lib/services/slack-digest.ts`):** Formatted `#product-updates` summary with talking points for Sales & CS.
- **Hosted Changelog (`/c/[slug]`) & Custom Domains (`src/lib/services/vercel-domains.ts`):** Automatic custom domain registration and SSL provisioning via the Vercel Domains API + `src/middleware.ts` host rewriting.
- **SaaS Plumbing:** Next.js 15 (App Router), React 19, Tailwind CSS v4, Prisma + PostgreSQL, Supabase Auth, Dodo Payments, Resend, PostHog, and Sentry.

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set:
   - `DATABASE_URL` & `DIRECT_URL` (PostgreSQL)
   - `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GROQ_API_KEY` or `GEMINI_API_KEY`
   - `GITHUB_WEBHOOK_SECRET`
   - `VERCEL_API_TOKEN` & `VERCEL_PROJECT_ID` (for custom domains)
   - `DODO_PAYMENTS_API_KEY` & `RESEND_API_KEY`

3. **Run the development server:**
   ```bash
   npm run dev
   ```

4. **Run tests:**
   ```bash
   npm test
   ```
