import { describe, it, expect, vi } from "vitest";
import { PRO_PLAN_CONFIG, verifyDodoWebhook } from "./dodo";
import { Webhook } from "standardwebhooks";

describe("Dodo Payments Plan & Configuration", () => {
  it("defines the Pro plan with regular price $49 and 50% discount", () => {
    expect(PRO_PLAN_CONFIG.basePriceUsd).toBe(49);
    expect(PRO_PLAN_CONFIG.discountPercentage).toBe(50);
    expect(PRO_PLAN_CONFIG.discountedPriceUsd).toBe(24.5);
    expect(PRO_PLAN_CONFIG.billingInterval).toBe("month");
    expect(PRO_PLAN_CONFIG.maxCompetitors).toBe(15);
  });
});

describe("Dodo Payments Webhook Verification", () => {
  const secret = `whsec_${Buffer.from("12345678901234567890123456789012").toString("base64")}`;

  it("successfully validates standard webhook signature", () => {
    process.env.DODO_PAYMENTS_WEBHOOK_KEY = secret;

    const payload = JSON.stringify({
      type: "subscription.active",
      data: {
        subscription_id: "sub_12345",
        metadata: { userId: "user_1", orgId: "org_1" },
      },
    });

    const wh = new Webhook(secret);
    const webhookId = "msg_test_123";
    const timestamp = new Date();
    // Generate signature using standardwebhooks
    const signature = wh.sign(webhookId, timestamp, payload);

    const verified = verifyDodoWebhook(payload, {
      id: webhookId,
      signature,
      timestamp: String(Math.floor(timestamp.getTime() / 1000)),
    }) as any;

    expect(verified).toBeDefined();
    expect(verified.type).toBe("subscription.active");
    expect(verified.data.subscription_id).toBe("sub_12345");
  });

  it("rejects invalid webhook signatures", () => {
    process.env.DODO_PAYMENTS_WEBHOOK_KEY = secret;
    const payload = JSON.stringify({ type: "subscription.active" });

    expect(() => {
      verifyDodoWebhook(payload, {
        id: "msg_fake",
        signature: "v1,invalid_signature_hash",
        timestamp: String(Math.floor(Date.now() / 1000)),
      });
    }).toThrow();
  });

  it("throws if webhook secret is not configured", () => {
    const original = process.env.DODO_PAYMENTS_WEBHOOK_KEY;
    delete process.env.DODO_PAYMENTS_WEBHOOK_KEY;

    expect(() => {
      verifyDodoWebhook("{}", {
        id: "id",
        signature: "sig",
        timestamp: "12345",
      });
    }).toThrow("DODO_PAYMENTS_WEBHOOK_KEY is not configured");

    process.env.DODO_PAYMENTS_WEBHOOK_KEY = original;
  });
});
