# Motivecho Crawler Architecture & Noise-Suppression System

This document provides a comprehensive reference on the Motivecho competitive intelligence crawler pipeline, its deployment topology, Cloudflare Free Tier guardrails, and its 5-layer noise-suppression architecture.

---

## 1. System Topology & Monorepo Architecture

- **Frontend, API & Database (Vercel)**:
  - Framework: Next.js 15 (App Router, Server Actions, API Route Handlers).
  - Database: Supabase PostgreSQL via Prisma ORM (`src/lib/prisma.ts`).
  - Production Domain: `https://motivecho.com`
  - Internal API Endpoints:
    - `POST /api/internal/crawler/callback`: Ingests crawl results, stores snapshots in Radar Vault, evaluates change significance, and creates user alerts.
    - `POST /api/internal/crawler/dlq-alert`: Self-healing dead-letter queue (DLQ) handler that resets rate-limited jobs to `idle` and recovers stuck domains to `active`.
    - `GET /api/internal/crawler/jobs`: Watchdog and scheduled job feeder with a 45-minute timeout window.
- **Crawler Worker (Cloudflare Workers)**:
  - Directory: `workers/crawler/`
  - Worker Name: `motivecho-crawler`
  - Worker URL: `https://motivecho-crawler.deepakmardi22.workers.dev`
  - Tech Stack: Cloudflare Workers, Cloudflare Browser Rendering (`@cloudflare/puppeteer`), Cloudflare Queues (`crawl-jobs-queue`, `diff-ai-queue`), Supabase Storage.
  - Deploy Command: `npm run deploy:crawler` (runs `cd workers/crawler && npx wrangler deploy --config ./wrangler.toml`).

---

## 2. Cloudflare Free Tier Operational Guardrails

Cloudflare Workers Free Tier enforces strict runtime quotas that this crawler is specifically designed to respect:
- **10 min/day Browser Quota**: The crawler caps fullpage viewport rendering height to 4,500px, immediately closes browser sessions via `finally` blocks, and uses HTTP 200 text snapshot fallbacks if the browser is rate-limited.
- **1 Browser Launch per 20 Seconds Limit**: The worker enforces an isolate-level 20.5-second cooldown (`lastBrowserLaunchTime`), reconnects to warm idle sessions via `puppeteer.sessions(env.BROWSER)`, and catches 429 rate limits to trigger queue backoff (`msg.retry({ delaySeconds: 25 })`).
- **Monotonic Staggering**: Bulk enrollments and manual recrawls are monotonically staggered by `totalTriggered * 25s` (`0s, 25s, 50s, 75s...`) in `src/lib/services/domain.ts` and `scripts/recrawl-active-surfaces.ts` to ensure jobs arrive one at a time.
- **Self-Healing Queue Recovery**: If a job exhausts retries and hits the DLQ, `handleDlqJob` alerts Vercel, which resets the page status to `idle` (or preserves `success` if snapshots exist) and sets the domain back to `active`.

---

## 3. The 5-Layer Anti-Noise Architecture

Market leaders in competitive intelligence (Klue, Crayon, Visualping, Fluxguard, Firecrawl) eliminate false positives by filtering noise across network, visual, DOM, text, and AI layers. Motivecho implements all 5 layers:

```
[Target URL]
     │
     ▼
[Layer 1: Network-Level Interception] ──► Abort media (.mp4, .webm), trackers & chat/consent scripts
     │
     ▼
[Layer 2: Visual & DOM Stabilization] ──► Blank <canvas>/<video>/3D, freeze marquee & carousels
     │
     ▼
[Layer 3: Structural DOM Normalizer]  ──► Strip noise containers, normalize vanity counters to [METRIC_COUNTER]
     │
     ▼
[Layer 4: Diff Engine Noise Exclusion] ──► Exclude volatile lines (fixed keyword bypass), Jaccard similarity
     │
     ▼
[Layer 5: AI Motive Significance Gate] ──► Gemini/Groq LLM evaluates threatScore & relevanceScore; suppress if noise
     │
     ▼
[Vercel Radar Vault & Alert Dispatch]  ──► Vault stores clean history; alerts sent ONLY on genuine moves
```

---

### Layer 1: Network-Level Noise & Media Interception
**File**: [`workers/crawler/src/crawler.ts`](file:///Users/deepakmardi/dev/competitor-radar/workers/crawler/src/crawler.ts)

- **Media Stream Abort**:
  - *What*: Aborts all requests where `resourceType === 'media'` or URLs matching `/\.(?:mp4|webm|ogg|avi|mov|m3u8|mp3|wav|flv)/i`.
  - *Why*: Eliminates auto-playing hero background video frame differences across crawls, stops WebGL video feeder churn, and conserves Cloudflare Worker isolate memory.
- **Customer Support & Chat Widget Abort**:
  - *What*: Aborts network requests matching `intercom.io`, `crisp.chat`, `drift.com`, `zendesk.com`, `tidio.co`, `helpscout.net`, `tawk.to`.
  - *Why*: Prevents live chat widgets from downloading or executing, ensuring floating bubbles never obscure footers or inject dynamic agent status messages.
- **Analytics & Session Replay Abort**:
  - *What*: Aborts requests matching `hotjar.com`, `clarity.ms`, `fullstory.com`, `segment.io`, `google-analytics.com`, `posthog.com`, `mixpanel.com`.
  - *Why*: Stops analytics SDKs from mutating DOM attributes, generating random session IDs, or consuming CPU cycles.
- **Cookie Consent & GDPR Manager Abort**:
  - *What*: Aborts requests matching `onetrust.com`, `cookiebot.com`, `usercentrics.eu`, `trustarc.com`, `termly.io`, `didomi.io`, `axeptio.eu`, `klaro.org`.
  - *Why*: Neutralizes consent modals before their CSS/JS loads, preventing footer occlusion and stopping ephemeral cookie policies from appearing in snapshots.
- **Digital Adoption & Tour Guide Abort**:
  - *What*: Aborts requests matching `pendo.io`, `beamer.com`, `chameleon.io`, `appcues.com`, `walkme.com`, `userguiding.com`.
  - *Why*: Prevents in-app walkthrough modals and announcement banners from popping up during headless page rendering.
- **Self-Provider Bypass Guard**:
  - *What*: Verifies if the target competitor domain being crawled is the service itself (e.g., crawling `posthog.com`).
  - *Why*: Prevents accidentally blocking first-party assets when monitoring a competitor that provides analytics or chat software.

---

### Layer 2: Visual & DOM Dynamic Stabilization
**File**: [`workers/crawler/src/screenshot-capture.ts`](file:///Users/deepakmardi/dev/competitor-radar/workers/crawler/src/screenshot-capture.ts)

- **Dynamic Canvas & 3D Model Invisibility**:
  - *What*: Injects CSS `visibility: hidden !important; opacity: 0 !important;` on `canvas`, `video`, `spline-viewer`, `lottie-player`, `dotlottie-player`, and `[data-spline]`.
  - *Why*: Blanks out variable WebGL shader frames, rotating 3D meshes, and video loops without collapsing their height or shifting surrounding layout.
- **Marquee & Slider Transform Freezing**:
  - *What*: Injects CSS `animation: none !important; transform: none !important; transition: none !important;` on `marquee`, `[class*="marquee"]`, `[class*="ticker"]`, `[class*="carousel"]`, `[class*="slider-track"]`, `[class*="slick-track"]`, `[class*="swiper-wrapper"]`.
  - *Why*: Locks dynamic customer logo carousels and moving review tickers to static zero offsets so pixel coordinates match across runs.
- **Runtime Browser Animation Suspension**:
  - *What*: Executes in-page JavaScript to pause `<video>`/`<audio>`, stop `<marquee>`, pause and reset Lottie animations (`seek(0)`), stop Swiper/Slick autoplay, and zero track transforms.
  - *Why*: Halts active JavaScript animation loops and requestAnimationFrame cycles before the screenshot pixel snapshot is taken.
- **Visible Text Layout Exclusion**:
  - *What*: Temporarily sets `display: none` on marquees, tickers, and review sliders during browser `innerText` extraction.
  - *Why*: Prevents rotating customer quotes and review slides from entering the rendered page text.

---

### Layer 3: Structural DOM & Text Normalization
**File**: [`workers/crawler/src/normalizer.ts`](file:///Users/deepakmardi/dev/competitor-radar/workers/crawler/src/normalizer.ts)

- **Canvas, Video & 3D Tag Stripping**:
  - *What*: Strips `<canvas>`, `<video>`, `<audio>`, `<spline-viewer>`, `<lottie-player>`, `<dotlottie-player>` tags before text tokenization.
  - *Why*: Ensures non-textual canvas fallback text and media descriptors do not pollute SHA-256 hashes or text diffs.
- **Dynamic Container & Social Proof Stripping**:
  - *What*: Strips container elements with classes/IDs matching `marquee`, `ticker`, `infinite-scroll`, `logo-cloud`, `trustpilot`, `g2-widget`, `capterra`, `testimonial-slider`.
  - *Why*: Completely removes rotating customer reviews, partner logos, and third-party badges from the normalized text.
- **Vanity Metric Normalization**:
  - *What*: Replaces dynamic social proof numbers (`"Trusted by 10,243+ teams"`, `"Over 500M+ API calls"`, `"99.99% uptime guarantee"`, `"$1.2B in transactions"`) with `[METRIC_COUNTER]`.
  - *Why*: Prevents live customer signup counter increments, transaction volume updates, and uptime ticks from registering as content diffs.
- **Metric Counter Line Cleanup**:
  - *What*: Strips lines consisting exclusively of `[METRIC_COUNTER]` tokens.
  - *Why*: Eliminates orphan counter lines from lingering in the diff set after numbers are scrubbed.

---

### Layer 4: Diff Engine Noise Exclusion Fix
**Files**: [`workers/crawler/src/diff-filter.ts`](file:///Users/deepakmardi/dev/competitor-radar/workers/crawler/src/diff-filter.ts) & [`src/lib/utils/diff-filter.ts`](file:///Users/deepakmardi/dev/competitor-radar/src/lib/utils/diff-filter.ts)

- **Removal of Keyword Bypass Vulnerability**:
  - *What*: Removed `|| HIGH_INTENT_RE.test(line)` from the diff comparison loop (previously on line 123).
  - *Why*: The previous logic allowed volatile noise lines (e.g. cookie disclaimers or timestamps mentioning "free", "features", "api", or "enterprise") to bypass the volatile filter and force false-positive alerts.
- **Strict Volatile Line Exclusion**:
  - *What*: Requires `!isVolatileLine(line)` for any line to be considered in `addedLines` or `removedLines`.
  - *Why*: Guarantees that timestamps, copyright notices, session tokens, and cookie strings are unconditionally discarded regardless of what words they contain.
- **Metric Counter Volatility Recognition**:
  - *What*: Added `[METRIC_COUNTER]` recognition to `isVolatileLine`.
  - *Why*: Ensures that any residual metric counter lines are treated as volatile and excluded from diffs.
- **High-Intent Evaluation on Clean Content**:
  - *What*: Evaluates `HIGH_INTENT_RE` strictly across genuine, validated added/removed lines.
  - *Why*: Correctly flags real strategic moves (such as a new pricing tier or security capability) without being fooled by volatile noise.

---

### Layer 5: AI Significance Gate
**Files**: [`workers/crawler/src/index.ts`](file:///Users/deepakmardi/dev/competitor-radar/workers/crawler/src/index.ts) & [`src/app/api/internal/crawler/callback/route.ts`](file:///Users/deepakmardi/dev/competitor-radar/src/app/api/internal/crawler/callback/route.ts)

- **LLM Motive & Noise Evaluation**:
  - *What*: Calls Gemini / Groq with the clean diff and sets `hasMeaningfulChange = false` if the model returns `isMeaningfulChange === false` or `threatScore <= 15` with low relevance (`relevanceScore < 40`).
  - *Why*: Uses semantic intelligence to catch subtle marketing copy rephrasing, grammar tweaks, or low-value changes that slipped through regex layers.
- **Radar Vault Preservation**:
  - *What*: Preserves the new snapshot, clean text, and screenshot in the Radar Vault with `isSuppressedAiNoise: true`, but skips creating a `Change` record or sending notification emails.
  - *Why*: Keeps a complete, auditable historical timeline of competitor website versions while ensuring users only receive notifications for high-impact competitive shifts.
