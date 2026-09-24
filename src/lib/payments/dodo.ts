import DodoPayments from "dodopayments";
import { Webhook } from "standardwebhooks";

let dodoClientInstance: DodoPayments | null = null;
let configuredKey: string | null = null;

export function getDodoClient(): DodoPayments {
  const apiKey = process.env.DODO_PAYMENTS_API_KEY || "";
  const environment =
    (process.env.DODO_PAYMENTS_ENVIRONMENT as "test_mode" | "live_mode") ||
    "live_mode";

  if (!dodoClientInstance || configuredKey !== apiKey) {
    if (!apiKey) {
      console.warn(
        "[DodoPayments] DODO_PAYMENTS_API_KEY is missing. Operating with unauthenticated or dummy client.",
      );
    }
    dodoClientInstance = new DodoPayments({
      bearerToken: apiKey || "dodo_placeholder",
      environment,
    });
    configuredKey = apiKey;
  }
  return dodoClientInstance;
}

export const dodo = getDodoClient();

import {
  MAX_COMPETITORS_PER_ACCOUNT,
  MAX_SURFACES_PER_COMPETITOR,
} from "@/lib/constants/quotas";

export type BillingInterval = "month" | "year";

/** Monthly plan: $50 list → 15% off = $42/mo */
export const PRO_PLAN_MONTHLY = {
  productId:
    process.env.NEXT_PUBLIC_DODO_PRODUCT_ID_MONTHLY ||
    process.env.DODO_PAYMENTS_PRODUCT_ID_MONTHLY ||
    process.env.NEXT_PUBLIC_DODO_PRODUCT_ID ||
    process.env.DODO_PAYMENTS_PRODUCT_ID ||
    "pdt_0NoIw1FwgmDSydB1jGXpw",
  name: "Pro Intelligence — Monthly",
  priceUsd: 42,
  billingInterval: "month" as BillingInterval,
  savingsPercent: 0,
  label: "$42 / month",
};

/** Yearly plan: $600 list → 15% off = $510/yr = $42.50/mo */
export const PRO_PLAN_YEARLY = {
  productId:
    process.env.NEXT_PUBLIC_DODO_PRODUCT_ID_YEARLY ||
    process.env.DODO_PAYMENTS_PRODUCT_ID_YEARLY ||
    "pdt_0NoIw1pjTWlD4YlJqEJFJ",
  name: "Pro Intelligence — Yearly",
  priceUsd: 510,
  pricePerMonthUsd: 42.5,
  billingInterval: "year" as BillingInterval,
  savingsPercent: 15,
  label: "$510 / year",
};

/** Legacy alias — defaults to monthly for backward compatibility */
export const PRO_PLAN_CONFIG = {
  productId: PRO_PLAN_MONTHLY.productId,
  name: "Pro Intelligence",
  priceUsd: PRO_PLAN_MONTHLY.priceUsd,
  billingInterval: PRO_PLAN_MONTHLY.billingInterval,
  maxCompetitors: MAX_COMPETITORS_PER_ACCOUNT,
  maxSurfacesPerCompetitor: MAX_SURFACES_PER_COMPETITOR,
};

export const PRICING_TIERS = {
  pro: {
    name: "Pro Intelligence",
    priceMonthlyUsd: PRO_PLAN_MONTHLY.priceUsd,
    priceYearlyUsd: PRO_PLAN_YEARLY.priceUsd,
    maxDomains: MAX_COMPETITORS_PER_ACCOUNT,
    maxSurfacesPerCompetitor: MAX_SURFACES_PER_COMPETITOR,
    frequency: "Hourly automated crawls",
    history: "Unlimited",
    target: "Sales leaders & scaling SaaS teams",
    popular: true,
  },
};

export interface CreateCheckoutSessionParams {
  userId: string;
  userEmail: string;
  userName?: string;
  returnUrl?: string;
  billingInterval?: BillingInterval;
}

/**
 * Creates a Dodo Payments Hosted Checkout Session.
 * Supports monthly ($42/mo) and yearly ($510/yr) billing intervals.
 */
export async function createProCheckoutSession({
  userId,
  userEmail,
  userName,
  returnUrl,
  billingInterval = "month",
}: CreateCheckoutSessionParams) {
  const client = getDodoClient();
  const plan = billingInterval === "year" ? PRO_PLAN_YEARLY : PRO_PLAN_MONTHLY;
  const productId = plan.productId;

  if (!productId) {
    throw new Error(
      "Dodo Payments Product ID is not configured (DODO_PAYMENTS_PRODUCT_ID_MONTHLY / YEARLY)",
    );
  }

  const defaultReturnUrl =
    returnUrl ||
    `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/app/overview?billing_success=true`;

  const session = await client.checkoutSessions.create({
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
      userId,
      billingInterval,
    },
    return_url: defaultReturnUrl,
  });

  return {
    checkoutUrl: session.checkout_url,
    sessionId: session.session_id,
  };
}

/**
 * Creates a Customer Portal session for a subscriber to manage cards, invoices, or cancel.
 */
export async function createCustomerPortalSession(customerId: string) {
  if (!customerId) {
    throw new Error("Customer ID is required to open the billing portal");
  }

  const client = getDodoClient();
  const portalSession =
    await client.customers.customerPortal.create(customerId);

  return {
    portalUrl: portalSession.link,
  };
}

/**
 * Verifies the authenticity of incoming Dodo Payments webhooks using standardwebhooks.
 */
export function verifyDodoWebhook(
  rawPayload: string,
  headers: {
    id: string | null;
    signature: string | null;
    timestamp: string | null;
  },
) {
  const webhookKey = process.env.DODO_PAYMENTS_WEBHOOK_KEY;
  if (!webhookKey) {
    throw new Error("DODO_PAYMENTS_WEBHOOK_KEY is not configured");
  }

  if (!headers.id || !headers.signature || !headers.timestamp) {
    throw new Error("Missing required standard webhook verification headers");
  }

  const wh = new Webhook(webhookKey);
  return wh.verify(rawPayload, {
    "webhook-id": headers.id,
    "webhook-signature": headers.signature,
    "webhook-timestamp": headers.timestamp,
  });
}
