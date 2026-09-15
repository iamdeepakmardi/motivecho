# Motivecho Agent Guidelines & Deployment Architecture

## Deployment Topology (CRITICAL RULE)

- **Frontend & API Application**: Hosted exclusively on **Vercel** (`https://motivecho.com`).
  - Next.js 15 (App Router, Server Actions, API routes, authentication, billing, database access).
  - Do **NOT** deploy the Next.js application to Cloudflare Workers.
  - Vercel communicates with the background crawler via `INTERNAL_CRAWLER_URL="https://motivecho-crawler.deepakmardi22.workers.dev"`.

- **Crawler & Intelligence Worker**: Hosted on **Cloudflare Workers** (`motivecho-crawler`).
  - **ONLY** the crawler runs in Cloudflare Workers.
  - Directory: `workers/crawler/`
  - Name: `motivecho-crawler`
  - URL: `https://motivecho-crawler.deepakmardi22.workers.dev`
  - Responsibilities: Headless Browser Rendering (Puppeteer), screenshot capture, HTML extraction, Cloudflare Queues (`crawl-jobs-queue`, `diff-ai-queue`), and hourly scheduled cron runs (`0 * * * *`).
  - Deployment Command: `npm run deploy:crawler` (or `cd workers/crawler && npx wrangler deploy --config ./wrangler.toml`).
