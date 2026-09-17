# API Standards, Internal Routing & Billing Reference

This guide documents the API route conventions, internal worker endpoints, Dodo Payments billing integration, and webhook dispatchers in Motivecho.

---

## 1. Route Handler Architecture & Conventions

All route handlers in `src/app/api/` must follow standard conventions:

1. **Explicit Return Types & JSON Envelope**:
   ```typescript
   import { NextResponse } from "next/server";

   export async function GET(request: Request) {
     try {
       const data = await fetchSomeData();
       return NextResponse.json({ success: true, data });
     } catch (err: any) {
       console.error("[API Error /api/example]:", err);
       return NextResponse.json(
         { success: false, error: err.message || "Internal server error" },
         { status: err.status || 500 }
       );
     }
   }
   ```
2. **Dynamic Route Directives**:
   Route handlers performing dynamic database operations or using cookies/headers should declare:
   ```typescript
   export const dynamic = "force-dynamic";
   ```

---

## 2. Internal Worker APIs (`/api/internal/*`)

These routes allow the Cloudflare Crawler Worker to communicate with the Vercel backend.

### Authentication Guard
All internal endpoints require `INTERNAL_API_SECRET`:
```typescript
const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET || "";

function isAuthorized(request: Request): boolean {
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

### Key Internal Endpoints

#### 1. `GET /api/internal/crawler/due-pages`
- Called by Cloudflare Worker hourly cron or manual dispatch.
- Returns list of pages where `monitoring_jobs.next_scan_at <= now` and status is active.
- Supports `?previousSnapshot=1&pageId=<id>&domain=<domain>` to retrieve prior snapshot content for baseline comparison.

#### 2. `POST /api/internal/crawler/due-pages`
- Ingests completed crawl results from worker.
- Saves snapshot, detects changes, generates Gemini AI strategic motive analysis, updates competitor risk scores, and dispatches alerts.

#### 3. `PATCH /api/internal/crawler/due-pages`
- Updates crawl job status and sets next scheduled scan timestamp (`nextScanAt`).

#### 4. `POST /api/internal/vault`
- Direct ingestion endpoint for Radar Vault domain registration, historical snapshots, and global timeline entries.

---

## 3. Dodo Payments Webhook Integration

Motivecho integrates Dodo Payments for recurring subscription billing and Radar Vault Pro unlocks.

### Webhook Route
[src/app/api/webhooks/dodo/route.ts](file:///Users/deepakmardi/dev/competitor-radar/src/app/api/webhooks/dodo/route.ts)

### Critical Webhook Verification Rule
Never use `req.json()` before verifying the signature. Always read raw body text:
```typescript
import { Webhook } from "standardwebhooks";
import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

export async function POST(req: Request) {
  const webhookKey = process.env.DODO_PAYMENTS_WEBHOOK_KEY;
  if (!webhookKey) {
    return NextResponse.json({ error: "Missing webhook key" }, { status: 500 });
  }

  const rawBody = await req.text();
  const wh = new Webhook(webhookKey);

  let event: any;
  try {
    event = wh.verify(rawBody, {
      id: req.headers.get("webhook-id") || "",
      signature: req.headers.get("webhook-signature") || "",
      timestamp: req.headers.get("webhook-timestamp") || "",
    });
  } catch (err) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // Handle Event Types:
  switch (event.type) {
    case "subscription.active":
    case "payment.succeeded": {
      const orgId = event.data?.metadata?.orgId;
      if (orgId && db) {
        await db.update(schema.organizations)
          .set({
            tier: "pro",
            subscriptionStatus: "active",
            dodoCustomerId: event.data.customer?.id,
            dodoSubscriptionId: event.data.subscription_id,
            currentPeriodEnd: new Date(event.data.next_billing_date),
          })
          .where(eq(schema.organizations.id, orgId));

        // Record transaction ledger entry
        await db.insert(schema.billingTransactions).values({
          id: `tx-${Date.now()}-${event.data.payment_id}`,
          orgId,
          dodoPaymentId: event.data.payment_id,
          dodoSubscriptionId: event.data.subscription_id,
          dodoCustomerId: event.data.customer?.id,
          amount: event.data.amount,
          currency: event.data.currency || "USD",
          status: "succeeded",
        });
      }
      break;
    }
    case "subscription.cancelled":
    case "subscription.expired": {
      const orgId = event.data?.metadata?.orgId;
      if (orgId && db) {
        await db.update(schema.organizations)
          .set({ tier: "free", subscriptionStatus: "cancelled" })
          .where(eq(schema.organizations.id, orgId));
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
```

---

## 4. Notification & Alert Dispatchers

When high-impact competitor changes are verified:

1. **Email Alerts (Resend)**:
   - Implemented in [src/lib/services/email/resend.ts](file:///Users/deepakmardi/dev/competitor-radar/src/lib/services/email/resend.ts).
   - Only sent if `impact === "high"` and user preference `highImpactEmail` is true.
2. **Slack & Discord Webhooks**:
   - Implemented in [src/lib/services/webhooks/dispatcher.ts](file:///Users/deepakmardi/dev/competitor-radar/src/lib/services/webhooks/dispatcher.ts).
   - Formats interactive rich embed cards with threat scores, motive analysis, and sales counter-scripts.
