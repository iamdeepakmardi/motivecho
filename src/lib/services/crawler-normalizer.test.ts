import { describe, it, expect } from "vitest";
import {
  normalizeHtml,
  isSoft404Content,
  isBotChallengeContent,
} from "../../../workers/crawler/src/normalizer";

describe("Crawler Normalizer Audit Regressions", () => {
  it("does not truncate document after inline SVG", async () => {
    const html = `
      <!DOCTYPE html>
      <html>
        <head><title>Competitor Pricing</title></head>
        <body>
          <header>
            <a href="/">
              <svg width="24" height="24" viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5z"/></svg>
              <span>Acme Corp</span>
            </a>
          </header>
          <main>
            <h1>Pricing Plans</h1>
            <section class="pricing-card">
              <h2>Pro Tier</h2>
              <p class="price">$49 / month</p>
              <p>Includes unlimited API keys and SSO authentication.</p>
            </section>
          </main>
        </body>
      </html>
    `;

    const { cleanText } = await normalizeHtml(html);
    expect(cleanText).toContain("Pricing Plans");
    expect(cleanText).toContain("Pro Tier");
    expect(cleanText).toContain("$49 / month");
    expect(cleanText).toContain("Includes unlimited API keys and SSO authentication.");
  });

  it("does not strip Tailwind overflow-hidden elements", async () => {
    const html = `
      <div class="w-full overflow-hidden rounded-xl border p-6">
        <h2 class="text-xl font-bold">Enterprise Plan</h2>
        <p class="text-gray-600">$199 / mo</p>
        <span class="overflow-hidden inline-block">Dedicated Account Manager</span>
      </div>
    `;

    const { cleanText } = await normalizeHtml(html);
    expect(cleanText).toContain("Enterprise Plan");
    expect(cleanText).toContain("$199 / mo");
    expect(cleanText).toContain("Dedicated Account Manager");
  });

  it("correctly strips elements with genuine hidden attributes", async () => {
    const html = `
      <div>
        <p>Visible active feature</p>
        <div hidden>Secret unreleased text</div>
        <span hidden="hidden">Archived promo code</span>
      </div>
    `;

    const { cleanText } = await normalizeHtml(html);
    expect(cleanText).toContain("Visible active feature");
    expect(cleanText).not.toContain("Secret unreleased text");
    expect(cleanText).not.toContain("Archived promo code");
  });

  it("preserves header content (hero sections and H1s)", async () => {
    const html = `
      <header class="hero-section">
        <h1>Antigravity AI Platform</h1>
        <p class="subtitle">Next generation software intelligence engine</p>
      </header>
    `;

    const { cleanText } = await normalizeHtml(html);
    expect(cleanText).toContain("Antigravity AI Platform");
    expect(cleanText).toContain("Next generation software intelligence engine");
  });

  it("normalizes vanity metric counters with social proof keywords", async () => {
    const html = `
      <section>
        <p>Trusted by over 15,000 developers worldwide</p>
        <p>Loved by 250,000 customers</p>
        <p>Powering 500 enterprise businesses</p>
      </section>
    `;

    const { cleanText } = await normalizeHtml(html);
    expect(cleanText).toContain("[METRIC_COUNTER]");
    expect(cleanText).not.toContain("15,000");
    expect(cleanText).not.toContain("250,000");
  });

  it("preserves plan limits and seat allocations without erasing them into [METRIC_COUNTER]", async () => {
    const html = `
      <section>
        <p>Includes up to 5 users on Team tier</p>
        <p>10 team members included in Pro plan</p>
        <p>Access for 20 seats with SAML SSO</p>
      </section>
    `;

    const { cleanText } = await normalizeHtml(html);
    expect(cleanText).toContain("5 users");
    expect(cleanText).toContain("10 team members");
    expect(cleanText).toContain("20 seats");
    expect(cleanText).not.toContain("[METRIC_COUNTER]");
  });

  it("does not flag prices containing 1404 as a soft-404", () => {
    const content = "Annual Enterprise Subscription: $1,404 / year billed upfront.";
    expect(isSoft404Content("", content)).toBe(false);
  });

  it("correctly identifies true 404 pages", () => {
    const content = "404 Not Found. The page you are looking for does not exist.";
    expect(isSoft404Content("", content)).toBe(true);
  });

  it("does not falsely trigger bot challenge on legitimate pages embedding Turnstile SDK", () => {
    const legitimateHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Stripe Checkout & Pricing Documentation</title>
          <script src="https://challenges.cloudflare.com/turnstile/v0/api.js"></script>
        </head>
        <body>
          <main>
            <h1>Complete Developer Documentation</h1>
            <p>Comprehensive guide to integrating credit card and ACH payments into your web app.</p>
          </main>
        </body>
      </html>
    `;
    expect(isBotChallengeContent(legitimateHtml)).toBe(false);
  });

  it("triggers bot challenge on true Cloudflare/DataDome challenge screens", () => {
    const challengeHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Just a moment...</title>
        </head>
        <body>
          <h2>Checking your browser before accessing example.com</h2>
          <div id="cf-turnstile"></div>
        </body>
      </html>
    `;
    expect(isBotChallengeContent(challengeHtml)).toBe(true);
  });
});
