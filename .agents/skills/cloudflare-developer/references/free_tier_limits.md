# Cloudflare Free Tier Limits & Pricing Reference

Up-to-date reference for Cloudflare serverless & edge products on the **Workers Free Plan**.

---

## 1. Cloudflare Workers (Compute)

| Resource | Free Tier Limit | Paid Tier ($5/mo base) |
| :--- | :--- | :--- |
| **Requests** | 100,000 requests / day (resets 00:00 UTC) | 10 million / month included (+$0.30/M) |
| **CPU Time** | **10 ms** per request | Up to 30,000 ms (Standard / Unbound) |
| **Wall Clock Time** | Limited by CPU time | Up to 15 minutes for cron/queue, 30s HTTP |
| **Memory** | 128 MB | 128 MB default (up to 512MB/1GB configurable) |
| **Subrequests (`fetch`)**| **50** per request | 1,000 per request |
| **Script Size** | 10 MB (compressed) | 10 MB (compressed) |
| **Environment Variables**| 128 per worker, 5 KB each | 128 per worker, 5 KB each |
| **Simultaneous Connections** | 6 open connections | 32 open connections |

> **Critical Free Tier Gotcha**: The **10ms CPU limit** on Workers Free measures *active JavaScript execution time*, not waiting time for `fetch()` or database queries. CPU-heavy parsing, heavy regex, or crypto operations can easily exceed 10ms and trigger `Error 1102 (Worker exceeded CPU limit)`.

---

## 2. Cloudflare KV (Key-Value Storage)

| Operation | Free Tier Limit | Paid Tier |
| :--- | :--- | :--- |
| **Read operations** | **100,000** reads / day | 10 million / mo included (+$0.50/M) |
| **Write operations** | **1,000** writes / day | 1 million / mo included (+$5.00/M) |
| **Delete operations** | **1,000** deletes / day | 1 million / mo included (+$5.00/M) |
| **List operations** | **1,000** lists / day | 1 million / mo included (+$5.00/M) |
| **Stored Data** | **1 GB** total | 1 GB included (+$0.50/GB-mo) |
| **Max Key Size** | 512 bytes | 512 bytes |
| **Max Value Size** | 25 MB | 25 MB |

> **Free Tier Gotcha**: Only 1,000 writes/day! Do NOT use KV as a high-frequency write log or user-session write target on the free tier. Cache aggressively in-memory before writing to KV.

---

## 3. Cloudflare D1 (Serverless SQL Database)

| Resource / Operation | Free Tier Limit | Paid Tier |
| :--- | :--- | :--- |
| **Rows Read** | **5,000,000** rows / day | 25 billion / month included (+$0.001/M) |
| **Rows Written** | **100,000** rows / day | 50 million / month included (+$1.00/M) |
| **Storage Capacity** | **500 MB** total across DBs | 5 GB included (+$0.75/GB-mo) |
| **Max Databases** | 10 | 50,000 |
| **Max DB Size** | 500 MB per database | 10 GB per database |

> **Enforcement Update (Sept 2026)**: Daily limits are strictly enforced. Exceeding 5M reads or 100k writes will immediately return error `Your account has exceeded D1's free tier daily row read/write limit` until midnight UTC. Add database indexes to prevent full table scans.

---

## 4. Cloudflare R2 (Object Storage - S3-Compatible)

| Operation / Storage | Free Tier Limit | Paid Tier |
| :--- | :--- | :--- |
| **Storage** | **10 GB** / month | $0.015 / GB-month |
| **Class A (Writes, List, Create)** | **1,000,000** ops / month | $4.50 / million ops |
| **Class B (Reads, Get)** | **10,000,000** ops / month | $0.36 / million ops |
| **Egress (Data Transfer Out)** | **100% Free / Unlimited** | **100% Free / Unlimited** |

> **Pro Tip**: R2 has zero egress fees. It is ideal for storing crawler HTML snapshots, assets, and backups.

---

## 5. Cloudflare Workers AI & Vectorize

| Service | Free Tier Allocation | Notes |
| :--- | :--- | :--- |
| **Workers AI** | 10,000 Neurons / day | Resets daily; suitable for small embeddings & classification |
| **Vectorize** | 30,000 queried vectors / month, 5M stored dimensions | Great for semantic similarity & search |
| **AI Gateway** | Free (unlimited logging & caching) | Use for caching external OpenAI / Anthropic / Groq requests |

---

## 6. Cloudflare Browser Rendering

| Plan | Limit |
| :--- | :--- |
| **Workers Free** | Extremely restricted or trial only (requires Workers Paid to enable broadly) |
| **Workers Paid ($5/mo)** | **10 million session seconds** included / month |

> **Tip for Crawlers**: If running on Workers Free, prefer lightweight HTTP fetching (`fetch` + HTML parser like `cheerio`) rather than full headless browser sessions.
