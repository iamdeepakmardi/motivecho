# Cloudflare Developer & Wrangler Workflow Reference

Essential CLI commands, patterns, and configuration tips for developing on Cloudflare.

---

## 1. Wrangler Configuration (`wrangler.jsonc` / `wrangler.toml`)

Always ensure `nodejs_compat` is enabled when working with Next.js / OpenNext:

```jsonc
{
  "name": "my-worker",
  "main": ".open-next/worker.js",
  "compatibility_date": "2024-09-23",
  "compatibility_flags": [
    "nodejs_compat"
  ],
  "kv_namespaces": [
    { "binding": "CACHE_KV", "id": "<KV_ID>" }
  ],
  "d1_databases": [
    { "binding": "DB", "database_name": "prod-db", "database_id": "<D1_ID>" }
  ],
  "r2_buckets": [
    { "binding": "STORAGE_BUCKET", "bucket_name": "prod-storage" }
  ]
}
```

---

## 2. Essential Wrangler Commands

### Type Generation for Bindings
Automatically generate TypeScript definitions for `env` bindings (`env.DB`, `env.KV`, etc.):
```bash
npx wrangler types --env-interface CloudflareEnv
```
*(Produces `worker-configuration.d.ts` so TypeScript auto-completes all Cloudflare bindings).*

### Live Debugging & Tail Logs
Stream live request logs, console logs, and errors from deployed production/staging Workers:
```bash
npx wrangler tail
# Filter by status:
npx wrangler tail --status error
```

### Local Edge Emulation vs Remote Testing
```bash
# Run locally with workerd runtime
npx wrangler dev

# Run locally but connect to remote production D1/KV bindings
npx wrangler dev --remote
```

### Secret Management
Never commit API tokens to `wrangler.jsonc` or Git:
```bash
# Store an encrypted secret on Cloudflare:
npx wrangler secret put OPENAI_API_KEY

# List existing secret keys (values stay masked):
npx wrangler secret list
```

---

## 3. Querying Cloudflare Docs Directly

If the `cloudflare-docs` MCP server is enabled, queries use `search_cloudflare_documentation`.

You can also run a quick CLI search against Cloudflare's documentation MCP endpoint using `curl`:
```bash
curl -s -X POST https://docs.mcp.cloudflare.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "search_cloudflare_documentation",
      "arguments": { "query": "D1 batch transactions" }
    }
  }'
```
