import { describe, it, expect } from "bun:test";
import { normalizeHtml as normalizeFrontend } from "./normalizer";
import { normalizeHtml as normalizeWorker } from "../../../../workers/crawler/src/normalizer";
import { createWebhookSignature } from "../webhooks/dispatcher";

describe("Harvested Capabilities Verification", () => {
  it("Domain B: ensures 100% byte-for-byte SHA-256 parity between Frontend and Worker normalizers", async () => {
    const sampleHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Test Page</title>
          <link rel="canonical" href="https://example.com" />
        </head>
        <body>
          <input type="hidden" name="_csrf" value="random_csrf_token_123" />
          <input type="hidden" name="__RequestVerificationToken" value="xyz987" />
          <select class="currency-switcher"><option>USD</option><option>EUR</option></select>
          <div class="didomi-popup-container">Cookie details</div>
          <div class="cookie-banner">Accept cookies</div>
          <div id="onetrust-banner-sdk">OneTrust banner</div>
          <h1 data-build-id="build-99214">Pricing & Plans</h1>
          <p>Updated 5 minutes ago</p>
          <p>Join 50,000+ teams today</p>
          <p>Enterprise plan is $99/mo</p>
          <img src="https://example.com/hero.png?v=98124&hash=abc" alt="Hero" />
        </body>
      </html>
    `;

    const frontendResult = await normalizeFrontend(sampleHtml);
    const workerResult = await normalizeWorker(sampleHtml);

    // Verify dynamic CSRF tokens and banners were stripped
    expect(frontendResult.cleanText).not.toContain("random_csrf_token_123");
    expect(frontendResult.cleanText).not.toContain("OneTrust banner");
    expect(frontendResult.cleanText).not.toContain("5 minutes ago");
    expect(frontendResult.cleanText).toContain("Enterprise plan is $99/mo");

    // Verify exact equality between Frontend and Worker SHA-256
    expect(frontendResult.sha256Hash).toBe(workerResult.sha256Hash);
    expect(frontendResult.cleanText).toBe(workerResult.cleanText);
  });

  it("Domain E: generates deterministic HMAC-SHA256 signatures via Web Crypto API", async () => {
    const secret = "whsec_test_secret_key_12345";
    const payload = { event: "change.detected", competitor: "Linear", timestamp: "2026-09-17T00:00:00Z" };

    const sig1 = await createWebhookSignature(secret, payload);
    const sig2 = await createWebhookSignature(secret, payload);

    expect(sig1).toBe(sig2);
    expect(sig1.length).toBe(64); // 256 bits = 64 hex characters
    expect(/^[0-9a-f]{64}$/.test(sig1)).toBe(true);
  });
});
