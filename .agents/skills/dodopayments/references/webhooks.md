# Dodo Payments Webhook Integration Reference

Webhooks provide real-time updates on payment outcomes, recurring renewals, and subscription changes.

---

## 1. Prerequisites

Install the standard webhooks verification library:

```bash
npm install standardwebhooks
```

Add your webhook signing key to `.env.local`:

```env
DODO_PAYMENTS_WEBHOOK_KEY=whsec_your_webhook_key_here
```

---

## 2. Next.js App Router Webhook Route Handler

Create `src/app/api/webhook/dodo/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { Webhook } from 'standardwebhooks';

export async function POST(req: NextRequest) {
  const secret = process.env.DODO_PAYMENTS_WEBHOOK_KEY;
  if (!secret) {
    console.error('DODO_PAYMENTS_WEBHOOK_KEY is not configured');
    return NextResponse.json({ error: 'Webhook secret misconfigured' }, { status: 500 });
  }

  // 1. Extract required signature headers
  const webhookId = req.headers.get('webhook-id');
  const webhookSignature = req.headers.get('webhook-signature');
  const webhookTimestamp = req.headers.get('webhook-timestamp');

  if (!webhookId || !webhookSignature || !webhookTimestamp) {
    return NextResponse.json(
      { error: 'Missing standard webhook headers' },
      { status: 400 }
    );
  }

  // 2. Read raw payload text (CRITICAL: Do NOT parse JSON before verification)
  const rawBody = await req.text();

  // 3. Verify signature using standardwebhooks
  let event: any;
  try {
    const wh = new Webhook(secret);
    event = wh.verify(rawBody, {
      id: webhookId,
      signature: webhookSignature,
      timestamp: webhookTimestamp,
    });
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  // 4. Handle event types
  const eventType = event.type;
  const data = event.data;

  try {
    switch (eventType) {
      case 'subscription.active': {
        const subscriptionId = data.subscription_id;
        const customerId = data.customer?.customer_id;
        const userId = data.metadata?.userId;
        const planId = data.product_id;

        // TODO: Grant user subscription access in database
        console.log(`[Dodo] Subscription active: ${subscriptionId} for user ${userId}`);
        break;
      }

      case 'subscription.renewed': {
        const subscriptionId = data.subscription_id;
        // TODO: Extend user access window
        console.log(`[Dodo] Subscription renewed: ${subscriptionId}`);
        break;
      }

      case 'subscription.on_hold': {
        const subscriptionId = data.subscription_id;
        // TODO: Mark billing on hold, prompt user to update payment method
        console.log(`[Dodo] Subscription on hold: ${subscriptionId}`);
        break;
      }

      case 'subscription.plan_changed': {
        const subscriptionId = data.subscription_id;
        const newProductId = data.product_id;
        // TODO: Update user plan tier in DB
        console.log(`[Dodo] Plan changed: ${subscriptionId} to ${newProductId}`);
        break;
      }

      case 'subscription.cancelled': {
        const subscriptionId = data.subscription_id;
        // TODO: Mark subscription as cancelled; access remains until next_billing_date
        console.log(`[Dodo] Subscription cancelled: ${subscriptionId}`);
        break;
      }

      case 'subscription.expired': {
        const subscriptionId = data.subscription_id;
        // TODO: Revoke user paid entitlements
        console.log(`[Dodo] Subscription expired: ${subscriptionId}`);
        break;
      }

      case 'payment.succeeded': {
        const paymentId = data.payment_id;
        const amount = data.total_amount;
        console.log(`[Dodo] Payment succeeded: ${paymentId} ($${(amount / 100).toFixed(2)})`);
        break;
      }

      case 'payment.failed': {
        const paymentId = data.payment_id;
        console.warn(`[Dodo] Payment failed: ${paymentId}`);
        break;
      }

      default:
        console.log(`[Dodo] Unhandled webhook event: ${eventType}`);
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error(`Error processing webhook ${eventType}:`, err);
    return NextResponse.json({ error: 'Processing error' }, { status: 500 });
  }
}
```

---

## 3. Supported Webhook Event Types

| Event Type | Trigger | Typical Handler Action |
| :--- | :--- | :--- |
| `subscription.active` | Customer successfully subscribes | Grant paid entitlements, store `customer_id` and `subscription_id` |
| `subscription.renewed` | Recurring cycle billing succeeded | Extend entitlement expiration timestamp |
| `subscription.on_hold` | Recurring payment failed | Set account status to `past_due`, notify user |
| `subscription.plan_changed` | User upgraded or downgraded plan | Adjust quota limits / permissions |
| `subscription.cancelled` | User or admin cancelled renewal | Flag cancellation, retain access until period end |
| `subscription.expired` | Final billing period elapsed | Downgrade account to free tier |
| `payment.succeeded` | One-time or recurring payment captured | Record transaction ledger record / invoice |
| `payment.failed` | Card decline or insufficient funds | Alert customer or trigger dunning emails |
| `refund.succeeded` | Refund processed | Revoke entitlements if applicable |

---

## 4. Best Practices & Gotchas

1. **Raw Text Body**: Always use `await req.text()` before verification. Parsing into JSON and stringifying changes key ordering or whitespace and breaks the signature hash.
2. **Idempotency**: Store `webhook-id` in your database. If Dodo Payments retries a webhook due to a temporary network timeout, verify that `webhook-id` hasn't already been processed.
3. **Speed**: Return a `200 OK` or `200 { received: true }` within a few seconds. For heavy database jobs or external emails, enqueue them in a background worker or queue.
4. **Local Development**: Use `ngrok` or Cloudflare Tunnel to expose your local Next.js server (`ngrok http 3000`) and set the webhook URL in the Dodo Payments Dashboard under **Developer > Webhooks**.
