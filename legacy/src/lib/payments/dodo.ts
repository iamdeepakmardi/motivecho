import DodoPayments from "dodopayments";
import { Webhook } from "standardwebhooks";

/**
 * Dodo Payments Client Configuration
 */
let dodoClientInstance: DodoPayments | null = null;
let configuredKey: string | null = null;

export function getDodoClient(): DodoPayments {
  const apiKey = process.env.DODO_PAYMENTS_API_KEY || "";
  const environment =
    (process.env.DODO_PAYMENTS_ENVIRONMENT as "test_mode" | "live_mode") ||
    "test_mode";

  if (!dodoClientInstance || configuredKey !== apiKey) {
    if (!apiKey) {
      console.warn(
        "[DodoPayments] DODO_PAYMENTS_API_KEY is missing. Operating with unauthenticated or dummy client.",
      );
    }
    dodoClientInstance = new DodoPayments({
      bearerToken: apiKey || "dodo_test_placeholder",
      environment,
    });
    configuredKey = apiKey;
  }
  return dodoClientInstance;
}

export const dodo = getDodoClient();

/**
 * Pro Plan Configuration
 */
export const PRO_PLAN_CONFIG = {
  productId:
    process.env.NEXT_PUBLIC_DODO_PRODUCT_ID ||
    process.env.DODO_PAYMENTS_PRODUCT_ID ||
    "pdt_pro_radar_vault",
  name: "Pro",
  basePriceUsd: 49,
  discountPercentage: 20,
  discountedPriceUsd: 39,
  billingInterval: "month",
  maxCompetitors: 25,
};

export const PRICING_TIERS = {
  free: {
    name: "Scout",
    priceUsd: 0,
    maxDomains: 2,
    frequency: "Daily automated crawls",
    history: "30-day",
    target: "Indie founders & solo operators",
  },
  pro: {
    name: "Pro",
    priceUsd: 49,
    discountedPriceUsd: 39,
    maxDomains: 25,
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
  orgId: string;
  returnUrl?: string;
}

/**
 * Creates a Dodo Payments Hosted Checkout Session for the Pro Plan.
 */
export async function createProCheckoutSession({
  userId,
  userEmail,
  userName,
  orgId,
  returnUrl,
}: CreateCheckoutSessionParams) {
  const client = getDodoClient();
  const productId = PRO_PLAN_CONFIG.productId;

  if (!productId) {
    throw new Error(
      "Dodo Payments Product ID is not configured (NEXT_PUBLIC_DODO_PRODUCT_ID)",
    );
  }

  const defaultReturnUrl =
    returnUrl ||
    `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/app/settings?billing_success=true&session_id={CHECKOUT_SESSION_ID}`;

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
      orgId,
    },
    return_url: defaultReturnUrl,
  });

  return {
    checkoutUrl: session.checkout_url,
    sessionId: session.session_id,
  };
}

/**
 * Creates a Customer Portal session for a subscriber to manage their cards, invoices, or cancel.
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
