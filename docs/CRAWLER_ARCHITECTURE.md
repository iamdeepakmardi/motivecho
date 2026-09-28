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
  - _What_: Aborts all requests where `resourceType === 'media'` or URLs matching `/\.(?:mp4|webm|ogg|avi|mov|m3u8|mp3|wav|flv)/i`.
  - _Why_: Eliminates auto-playing hero background video frame differences across crawls, stops WebGL video feeder churn, and conserves Cloudflare Worker isolate memory.
- **Customer Support & Chat Widget Abort**:
  - _What_: Aborts network requests matching `intercom.io`, `crisp.chat`, `drift.com`, `zendesk.com`, `tidio.co`, `helpscout.net`, `tawk.to`.
  - _Why_: Prevents live chat widgets from downloading or executing, ensuring floating bubbles never obscure footers or inject dynamic agent status messages.
- **Analytics & Session Replay Abort**:
  - _What_: Aborts requests matching `hotjar.com`, `clarity.ms`, `fullstory.com`, `segment.io`, `google-analytics.com`, `posthog.com`, `mixpanel.com`.
  - _Why_: Stops analytics SDKs from mutating DOM attributes, generating random session IDs, or consuming CPU cycles.
- **Cookie Consent & GDPR Manager Abort**:
  - _What_: Aborts requests matching `onetrust.com`, `cookiebot.com`, `usercentrics.eu`, `trustarc.com`, `termly.io`, `didomi.io`, `axeptio.eu`, `klaro.org`.
  - _Why_: Neutralizes consent modals before their CSS/JS loads, preventing footer occlusion and stopping ephemeral cookie policies from appearing in snapshots.
- **Digital Adoption & Tour Guide Abort**:
  - _What_: Aborts requests matching `pendo.io`, `beamer.com`, `chameleon.io`, `appcues.com`, `walkme.com`, `userguiding.com`.
  - _Why_: Prevents in-app walkthrough modals and announcement banners from popping up during headless page rendering.
- **Self-Provider Bypass Guard**:
  - _What_: Verifies if the target competitor domain being crawled is the service itself (e.g., crawling `posthog.com`).
  - _Why_: Prevents accidentally blocking first-party assets when monitoring a competitor that provides analytics or chat software.

---

### Layer 2: Visual & DOM Dynamic Stabilization

**File**: [`workers/crawler/src/screenshot-capture.ts`](file:///Users/deepakmardi/dev/competitor-radar/workers/crawler/src/screenshot-capture.ts)

- **Dynamic Canvas & 3D Model Invisibility**:
  - _What_: Injects CSS `visibility: hidden !important; opacity: 0 !important;` on `canvas`, `video`, `spline-viewer`, `lottie-player`, `dotlottie-player`, and `[data-spline]`.
  - _Why_: Blanks out variable WebGL shader frames, rotating 3D meshes, and video loops without collapsing their height or shifting surrounding layout.
- **Marquee & Slider Transform Freezing**:
  - _What_: Injects CSS `animation: none !important; transform: none !important; transition: none !important;` on `marquee`, `[class*="marquee"]`, `[class*="ticker"]`, `[class*="carousel"]`, `[class*="slider-track"]`, `[class*="slick-track"]`, `[class*="swiper-wrapper"]`.
  - _Why_: Locks dynamic customer logo carousels and moving review tickers to static zero offsets so pixel coordinates match across runs.
- **Runtime Browser Animation Suspension**:
  - _What_: Executes in-page JavaScript to pause `<video>`/`<audio>`, stop `<marquee>`, pause and reset Lottie animations (`seek(0)`), stop Swiper/Slick autoplay, and zero track transforms.
  - _Why_: Halts active JavaScript animation loops and requestAnimationFrame cycles before the screenshot pixel snapshot is taken.
- **Visible Text Layout Exclusion**:
  - _What_: Temporarily sets `display: none` on marquees, tickers, and review sliders during browser `innerText` extraction.
  - _Why_: Prevents rotating customer quotes and review slides from entering the rendered page text.

---

### Layer 3: Structural DOM & Text Normalization

**File**: [`workers/crawler/src/normalizer.ts`](file:///Users/deepakmardi/dev/competitor-radar/workers/crawler/src/normalizer.ts)

- **Canvas, Video & 3D Tag Stripping**:
  - _What_: Strips `<canvas>`, `<video>`, `<audio>`, `<spline-viewer>`, `<lottie-player>`, `<dotlottie-player>` tags before text tokenization.
  - _Why_: Ensures non-textual canvas fallback text and media descriptors do not pollute SHA-256 hashes or text diffs.
- **Dynamic Container & Social Proof Stripping**:
  - _What_: Strips container elements with classes/IDs matching `marquee`, `ticker`, `infinite-scroll`, `logo-cloud`, `trustpilot`, `g2-widget`, `capterra`, `testimonial-slider`.
  - _Why_: Completely removes rotating customer reviews, partner logos, and third-party badges from the normalized text.
- **Vanity Metric Normalization**:
  - _What_: Replaces dynamic social proof numbers (`"Trusted by 10,243+ teams"`, `"Over 500M+ API calls"`, `"99.99% uptime guarantee"`, `"$1.2B in transactions"`) with `[METRIC_COUNTER]`.
  - _Why_: Prevents live customer signup counter increments, transaction volume updates, and uptime ticks from registering as content diffs.
- **Metric Counter Line Cleanup**:
  - _What_: Strips lines consisting exclusively of `[METRIC_COUNTER]` tokens.
  - _Why_: Eliminates orphan counter lines from lingering in the diff set after numbers are scrubbed.

---

### Layer 4: Diff Engine Noise Exclusion Fix

**Files**: [`workers/crawler/src/diff-filter.ts`](file:///Users/deepakmardi/dev/competitor-radar/workers/crawler/src/diff-filter.ts) & [`src/lib/utils/diff-filter.ts`](file:///Users/deepakmardi/dev/competitor-radar/src/lib/utils/diff-filter.ts)

- **Removal of Keyword Bypass Vulnerability**:
  - _What_: Removed `|| HIGH_INTENT_RE.test(line)` from the diff comparison loop (previously on line 123).
  - _Why_: The previous logic allowed volatile noise lines (e.g. cookie disclaimers or timestamps mentioning "free", "features", "api", or "enterprise") to bypass the volatile filter and force false-positive alerts.
- **Strict Volatile Line Exclusion**:
  - _What_: Requires `!isVolatileLine(line)` for any line to be considered in `addedLines` or `removedLines`.
  - _Why_: Guarantees that timestamps, copyright notices, session tokens, and cookie strings are unconditionally discarded regardless of what words they contain.
- **Metric Counter Volatility Recognition**:
  - _What_: Added `[METRIC_COUNTER]` recognition to `isVolatileLine`.
  - _Why_: Ensures that any residual metric counter lines are treated as volatile and excluded from diffs.
- **High-Intent Evaluation on Clean Content**:
  - _What_: Evaluates `HIGH_INTENT_RE` strictly across genuine, validated added/removed lines.
  - _Why_: Correctly flags real strategic moves (such as a new pricing tier or security capability) without being fooled by volatile noise.

---

### Layer 5: AI Significance Gate

**Files**: [`workers/crawler/src/index.ts`](file:///Users/deepakmardi/dev/competitor-radar/workers/crawler/src/index.ts) & [`src/app/api/internal/crawler/callback/route.ts`](file:///Users/deepakmardi/dev/competitor-radar/src/app/api/internal/crawler/callback/route.ts)

- **LLM Motive & Noise Evaluation**:
  - _What_: Calls Gemini / Groq with the clean diff and sets `hasMeaningfulChange = false` if the model returns `isMeaningfulChange === false` or `threatScore <= 15` with low relevance (`relevanceScore < 40`).
  - _Why_: Uses semantic intelligence to catch subtle marketing copy rephrasing, grammar tweaks, or low-value changes that slipped through regex layers.
- **Radar Vault Preservation**:
  - _What_: Preserves the new snapshot, clean text, and screenshot in the Radar Vault with `isSuppressedAiNoise: true`, but skips creating a `Change` record or sending notification emails.
  - _Why_: Keeps a complete, auditable historical timeline of competitor website versions while ensuring users only receive notifications for high-impact competitive shifts.

---

## 12 Production Edge Cases & Reliability Hardening

Comprehensive audit and hardening of crawler edge cases across Cloudflare Workers Free Tier, headless Chromium, and Next.js ingestion:

1. **Browser `innerText` Normalization Pipeline**
   - _What_: Unified browser-extracted `innerText` through `normalizeExtractedText()`, stripping timestamps, vanity counters, and formatting differences.
   - _Why_: Prevents tokenization mismatch and false diffs between fast HTTP crawls and browser crawls on the same page.
2. **Anti-Bot Challenge & WAF Interception in Headless Browser**
   - _What_: Added `isBotChallengeContent()` checks to both raw HTML and browser-rendered DOM, detecting Cloudflare Turnstile, DataDome, PerimeterX, and AWS WAF challenges.
   - _Why_: Suppresses diff creation and prevents CAPTCHA verification screens from being captured and alerted as competitor website updates.
3. **Dark Mode & Media Lock**
   - _What_: Emulated `prefers-color-scheme: light` and `prefers-reduced-motion: reduce` in Chromium before rendering.
   - _Why_: Prevents random dark/light theme flips based on system time or cookie defaults from causing full-page visual churn.
4. **Deterministic Locale & Timezone Emulation**
   - _What_: Set `Accept-Language: en-US,en;q=0.9` HTTP header and emulated `UTC` timezone via `page.emulateTimezone("UTC")`.
   - _Why_: Eliminates localized pricing currency shifts ($ vs € vs £) and localized date formats caused by Cloudflare worker data centers in different regions.
5. **Countdown Timer & Flash Sale Clock Scrubbing**
   - _What_: Injected CSS hiding `[data-timer]`, `.countdown`, and regex-scrubbed live countdown clocks (`02d 14h 23m 12s`, `12:45:30`).
   - _Why_: Prevents second-by-second ticking sale clocks and promotional deal timers from generating endless false-positive diff alerts.
6. **Modal Scroll-Lock Neutralization**
   - _What_: Injected CSS forcing `html, body { overflow: visible !important; position: static !important; height: auto !important; }`.
   - _Why_: Bypasses cookie banner and promotional popup scripts that freeze `body` height to `100vh`, ensuring full-page screenshots capture the entire page down to the footer.
7. **Client-Side SPA Soft-404 Re-Evaluation**
   - _What_: Re-evaluates `isSoft404Content()` on post-hydration browser DOM text and sets HTTP status to 404 if a client-side "Page Not Found" is rendered.
   - _Why_: Ensures client-rendered SPAs returning HTTP 200 shells with in-page 404s trigger backoff instead of reporting false content changes.
8. **Feature Comparison Matrix SVG Semantics**
   - _What_: Preserves `aria-label`, `<title>`, and `check`/`cross` class names as `[Included]` and `[Not Included]` before removing `<svg>` tags.
   - _Why_: Prevents pricing comparison tables from losing critical feature availability indicators when SVGs are stripped.
9. **Offscreen Cursor Movement & Active Element Blur**
   - _What_: Moves virtual mouse to `(-100, -100)` and blurs `document.activeElement` right before capturing screenshots.
   - _Why_: Eliminates accidental `:hover` dropdowns, tooltips, and `:focus-visible` outline rings that cause spurious pixel differences.
10. **Temporary Announcement Bar & Hiring Ticker Stripping**
    - _What_: Strips top announcement bars, webinar notices, and hiring alert containers in both DOM cleaner and screenshot CSS.
    - _Why_: Filters out ephemeral marketing alerts that do not represent core product or pricing changes.
11. **Lazy Image Eager Swapping**
    - _What_: Evaluates DOM script before capture to swap `data-src` / `data-srcset` to `src` and set `loading="eager"` on lazy-loaded images.
    - _Why_: Guarantees that offscreen and footer logos/diagrams render fully rather than appearing as blank placeholder boxes.
12. **Bounded Clipping on Fullpage Screenshots**
    - _What_: Enforces explicit `clip` bounding with a 4500px ceiling on fullpage screenshots instead of unconstrained Chromium fullpage expansion.
    - _Why_: Prevents texture allocation crashes and OOM errors on massive infinite-scroll pages (changelogs, feeds) while maintaining 1440px desktop fidelity.
