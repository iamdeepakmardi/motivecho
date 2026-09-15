---
name: cloudflare-developer
description: >-
  Use this skill when looking up Cloudflare documentation, checking Cloudflare product features,
  verifying free-tier quotas and pricing, optimizing Cloudflare Workers/OpenNext edge performance,
  or debugging Cloudflare deployments and bindings.
---

# Cloudflare Developer Workflow & Docs Skill

This skill guides the AI assistant in researching Cloudflare features, querying official documentation, verifying plan limits/pricing, and optimizing edge applications.

> [!IMPORTANT]
> **Hosting & Deployment Boundary**:
> - **ONLY the Crawler Worker (`motivecho-crawler`)** runs on Cloudflare Workers (`workers/crawler/`).
> - The **Next.js web application is deployed on Vercel** (`motivecho.com`).
> - Never deploy the root Next.js application to Cloudflare Workers. Deployment to Cloudflare is strictly for `workers/crawler/` via `npm run deploy:crawler`.

---

## 1. Documentation & Feature Lookups

When researching how a Cloudflare product works, its configuration schema, or API capabilities:

1. **Use the Cloudflare Documentation MCP Server**:
   If the `cloudflare-docs` MCP server is active, call the `search_cloudflare_documentation` tool with the specific query (e.g., `"D1 batch transactions"`, `"Workers cache API"`, `"wrangler jsonc format"`).
2. **Alternative Direct Query**:
   If the MCP tool is not in current scope, query the documentation endpoint directly via HTTP POST:
   ```bash
   curl -s -X POST https://docs.mcp.cloudflare.com/mcp \
     -H "Content-Type: application/json" \
     -H "Accept: application/json, text/event-stream" \
     -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_cloudflare_documentation","arguments":{"query":"<SEARCH_QUERY>"}}}'
   ```
3. Consult the [Wrangler Workflow Reference](./references/wrangler_workflow.md) for binding syntax and CLI operations.

---

## 2. Quota & Free Tier Verification

Before implementing database queries, caching strategies, or background tasks, verify that the implementation adheres to Cloudflare's free tier limits:

* Refer to the [Cloudflare Free Tier Limits & Pricing](./references/free_tier_limits.md) reference.
* **Workers CPU Budget**: Keep synchronous work under **10ms CPU time** on the Free tier. Offload heavy processing or use streaming where possible.
* **KV Operations**: Never write frequently to KV on Free (capped at 1,000 writes/day). Read heavily (100k/day), write sparingly.
* **D1 Rows**: Avoid unindexed full table scans; D1 enforces a strict 5M row read / 100k row write limit per day as of September 2026.
* **Subrequest Limits**: Do not spawn more than 50 outbound `fetch()` calls in a single Worker request.
* **Egress & Storage**: Leverage R2 for file and HTML snapshot storage, as R2 has zero egress fees and 10GB free storage.

---

## 3. Wrangler CLI & Edge Development

When developing or debugging edge code:

1. **Binding Types**: Always run `npx wrangler types` to ensure TypeScript interfaces match `wrangler.jsonc`.
2. **Live Inspection**: Use `npx wrangler tail` to capture live exceptions and unhandled promise rejections in edge runtime.
3. **OpenNext / Next.js on Workers**:
   * Ensure `nodejs_compat` is specified in `compatibility_flags`.
   * Verify edge-incompatible Node modules are shimmed or avoided.
