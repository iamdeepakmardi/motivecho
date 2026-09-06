# Dodo Payments Checkout Sessions & Subscriptions Reference

Complete reference for creating checkout sessions, handling recurring subscriptions, customer portal access, and handling redirects in Next.js App Router.

---

## 1. Installation & Client Setup

Install the official TypeScript SDK:

```bash
npm install dodopayments
```

Initialize the client in `src/lib/dodo.ts` (or equivalent service file):

```typescript
import DodoPayments from 'dodopayments';

export const dodo = new DodoPayments({
  bearerToken: process.env.DODO_PAYMENTS_API_KEY,
  environment: (process.env.DODO_PAYMENTS_ENVIRONMENT as 'test_mode' | 'live_mode') || 'test_mode',
});
```

Required environment variables in `.env.local`:

```env
DODO_PAYMENTS_API_KEY=dodo_test_... # or dodo_live_...
DODO_PAYMENTS_WEBHOOK_KEY=whsec_...
DODO_PAYMENTS_ENVIRONMENT=test_mode # 'test_mode' or 'live_mode'
NEXT_PUBLIC_DODO_PRODUCT_ID=pdt_...
```

---

## 2. Creating a Checkout Session (Next.js Route Handler)

Checkout sessions provide a secure, hosted checkout page handling payments, recurring subscriptions, localized currencies, taxes, and fraud protection.

> **Note**: Avoid using the deprecated `POST /payments` or `POST /subscriptions` dynamic checkout endpoints for new integrations; always use `client.checkoutSessions.create`.

### Route Handler: `src/app/api/checkout/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { dodo } from '@/lib/dodo';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { productId, userEmail, userName, userId, returnUrl } = body;

    if (!productId || !userEmail) {
      return NextResponse.json(
        { error: 'Missing required parameters (productId, userEmail)' },
        { status: 400 }
      );
    }

    const origin = req.headers.get('origin') || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    const session = await dodo.checkoutSessions.create({
      product_cart: [
        {
          product_id: productId,
          quantity: 1,
        },
      ],
      customer: {
        email: userEmail,
        name: userName || undefined,
      },
      metadata: {
        userId: userId || '',
      },
      return_url: returnUrl || `${origin}/app/vault?status=success&session_id={CHECKOUT_SESSION_ID}`,
    });

    return NextResponse.json({
      checkoutUrl: session.checkout_url,
      sessionId: session.session_id,
    });
  } catch (error: any) {
    console.error('Error creating checkout session:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to create checkout session' },
      { status: 500 }
    );
  }
}
```

### Client-Side Checkout Trigger (React Component)

```tsx
'use client';

import { useState } from 'react';
import { toast } from 'sonner';

export function UpgradeButton({ productId, userId, email }: { productId: string; userId: string; email: string }) {
  const [loading, setLoading] = useState(false);

  const handleCheckout = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          userId,
          userEmail: email,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start checkout');

      // Redirect user to hosted checkout page
      window.location.href = data.checkoutUrl;
    } catch (err: any) {
      toast.error(err.message || 'Checkout failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button onClick={handleCheckout} disabled={loading} className="btn-primary">
      {loading ? 'Redirecting to payment...' : 'Upgrade Now'}
    </button>
  );
}
```

---

## 3. Customer Billing Portal

The Customer Portal allows users to manage active subscriptions, update credit cards, switch plans, view invoices, or cancel subscriptions without custom billing UI.

### Route Handler: `src/app/api/billing/portal/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { dodo } from '@/lib/dodo';

export async function POST(req: NextRequest) {
  try {
    const { customerId } = await req.json();

    if (!customerId) {
      return NextResponse.json({ error: 'Customer ID is required' }, { status: 400 });
    }

    // Creates a temporary time-bound portal session for the customer
    const session = await dodo.customers.customerPortal.create(customerId);

    return NextResponse.json({ portalUrl: session.link });
  } catch (error: any) {
    console.error('Customer portal error:', error);
    return NextResponse.json(
      { error: error.message || 'Unable to open billing portal' },
      { status: 500 }
    );
  }
}
```

---

## 4. Subscription Lifecycles & Statuses

Dodo Payments subscriptions track the following states:

| Status | Description | Action Required |
| :--- | :--- | :--- |
| `pending` | Awaiting initial payment confirmation | Show pending state |
| `active` | Payment succeeded, subscription in good standing | Grant pro entitlements |
| `on_hold` | Payment failed or renewal missed | Show warning, prompt to update payment method |
| `cancelled` | Customer cancelled; remains active until period ends | Display period end date |
| `expired` | Billing period lapsed after cancellation or repeated failure | Revoke pro entitlements |
