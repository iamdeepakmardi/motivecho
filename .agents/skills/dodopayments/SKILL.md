---
name: dodopayments
description: >-
  Use this skill when integrating Dodo Payments, implementing checkout sessions,
  managing subscriptions and recurring billing, verifying and handling webhooks in Next.js,
  querying Dodo Payments documentation via MCP, or configuring Dodo Payments API keys and SDK.
---

# Dodo Payments Integration Skill

This skill guides the AI assistant in integrating and operating **Dodo Payments** for one-time purchases and recurring SaaS subscriptions, implementing Next.js App Router checkout flows, handling authenticated customer billing portals, verifying secure webhooks, and utilizing Dodo Payments MCP servers.

---

## 1. Quick Reference & Core Architecture

* **Merchant of Record (MoR)**: Dodo Payments handles global sales tax, VAT, compliance, and international billing across 150+ countries.
* **Modern Integration Flow**:
  1. **Checkout Session**: Generate server-side checkout session with product ID, user details, and return URL.
  2. **Hosted Payment**: Redirect customer to Dodo's hosted checkout page.
  3. **Webhook Reconciliation**: Receive verified webhook events (`subscription.active`, `payment.succeeded`) to grant entitlements.
  4. **Customer Management**: Provide self-serve billing portal links via `client.customers.customerPortal.create`.

---

## 2. Environment Variables & SDK Setup

Install dependencies:
```bash
npm install dodopayments standardwebhooks
```

Configure `.env.local` or Cloudflare Worker bindings:
```env
# Dodo Payments Credentials
DODO_PAYMENTS_API_KEY=dodo_test_... # or dodo_live_...
DODO_PAYMENTS_WEBHOOK_KEY=whsec_...
DODO_PAYMENTS_ENVIRONMENT=test_mode # 'test_mode' | 'live_mode'

# Product & Plan IDs
NEXT_PUBLIC_DODO_PRODUCT_ID=pdt_...
```

SDK Client initialization:
```typescript
import DodoPayments from 'dodopayments';

export const dodo = new DodoPayments({
  bearerToken: process.env.DODO_PAYMENTS_API_KEY,
  environment: (process.env.DODO_PAYMENTS_ENVIRONMENT as 'test_mode' | 'live_mode') || 'test_mode',
});
```

---

## 3. Creating Checkout Sessions

When implementing checkout buttons (e.g. for upgraded tiers or Radar Vault Pro access):

1. Consult [Checkout Sessions & Subscriptions Reference](./references/checkout_and_subscriptions.md).
2. Use `dodo.checkoutSessions.create`:
   ```typescript
   const session = await dodo.checkoutSessions.create({
     product_cart: [{ product_id: productId, quantity: 1 }],
     customer: { email: userEmail, name: userName },
     metadata: { userId },
     return_url: `${origin}/app/vault?session_id={CHECKOUT_SESSION_ID}`,
   });
   // Redirect customer to: session.checkout_url
   ```
3. Always associate the internal `userId` in `metadata` so webhook handlers can map the payment back to the user account.

---

## 4. Webhook Verification & Handling

When receiving payment callbacks:

1. Consult [Webhooks Integration Reference](./references/webhooks.md).
2. Verify headers using `standardwebhooks` (`webhook-id`, `webhook-signature`, `webhook-timestamp`).
3. **CRITICAL**: Never parse the request body with `req.json()` before signature verification. Always use `await req.text()`:
   ```typescript
   import { Webhook } from 'standardwebhooks';

   const wh = new Webhook(process.env.DODO_PAYMENTS_WEBHOOK_KEY!);
   const rawBody = await req.text();
   const event = wh.verify(rawBody, {
     id: req.headers.get('webhook-id')!,
     signature: req.headers.get('webhook-signature')!,
     timestamp: req.headers.get('webhook-timestamp')!,
   });
   ```
4. Handle the core lifecycle events:
   * `subscription.active` / `payment.succeeded` -> Grant access
   * `subscription.renewed` -> Extend access expiration
   * `subscription.on_hold` / `payment.failed` -> Alert user, lock access
   * `subscription.cancelled` -> Mark cancellation pending at period end
   * `subscription.expired` -> Revoke pro access

---

## 5. Dodo Payments MCP & Documentation Lookups

When researching API parameters, webhooks, or running live test operations:

1. Consult [MCP & API Reference](./references/mcp_and_api.md).
2. **Knowledge MCP (`dodo-knowledge`)**:
   Use `dodo-knowledge`'s `search_docs` tool to retrieve official guides, code snippets, and SDK specifications.
3. **API MCP (`dodopayments`)**:
   Use `dodopayments`'s `execute` tool to run TypeScript against the live or sandbox client.
4. If MCP is temporarily offline, use the curl session fallback documented in the reference to query `https://knowledge.dodopayments.com/mcp`.

---

## 6. Pre-flight Verification Checklist

* [ ] Product is created in Dodo Payments Dashboard (Test Mode).
* [ ] `DODO_PAYMENTS_API_KEY` and `DODO_PAYMENTS_WEBHOOK_KEY` are saved in environment variables.
* [ ] Checkout session includes `metadata: { userId: ... }`.
* [ ] Webhook endpoint reads `req.text()` and verifies signature before any database update.
* [ ] Webhook endpoint checks `webhook-id` to ensure idempotency.
* [ ] Cancel and return URLs redirect back to relevant app pages.
