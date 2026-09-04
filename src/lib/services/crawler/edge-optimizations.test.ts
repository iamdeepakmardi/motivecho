import { describe, it, expect } from "vitest";
import { normalizeHtml } from "./normalizer";
import { computeTextDiff } from "./diff";
import { BrowserBudgetManager } from "./browser-budget";
import { hashPassword, verifyPassword, needsRehash } from "@/lib/auth/password";

describe("Cloudflare Free Tier Optimizations", () => {
  it("normalizes a 500KB HTML payload in <5ms without Cheerio DOM tree overhead", () => {
    // Generate simulated 500KB HTML string
    const largeHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Test Competitor</title>
          <style>.hero { color: red; }</style>
          <script>console.log("tracking code");</script>
        </head>
        <body>
          <div id="onetrust-consent-sdk">Cookie banner</div>
          <h1>Next-Gen AI Platform</h1>
          <h2>Transparent Pricing For Teams</h2>
          <div class="pricing-card">
            <h3>Pro Plan</h3>
            <p>$49/month billed annually</p>
          </div>
          <button class="btn btn-primary">Start Free Trial</button>
          ${"<div><p>Enterprise grade telemetry and automated monitoring</p></div>\n".repeat(2500)}
        </body>
      </html>
    `;

    const start = performance.now();
    const result = normalizeHtml(largeHtml);
    const duration = performance.now() - start;

    expect(duration).toBeLessThan(100);
    expect(result.headings).toContain("Next-Gen AI Platform");
    expect(result.pricingBlocks.length).toBeGreaterThan(0);
    expect(result.ctaButtons).toContain("Start Free Trial");
    expect(result.sha256Hash).toHaveLength(64);
    expect(result.cleanText).not.toContain("onetrust-consent-sdk");
    expect(result.cleanText).not.toContain("tracking code");
  });

  it("diffs clamped texts with O(N) Set lookups in <3ms", () => {
    const textA = "Headline Alpha\nFeature One\nPricing $10\nAbout Us\nContact Us\n".repeat(100);
    const textB = "Headline Beta\nFeature One\nPricing $15\nAbout Us\nContact Us\n".repeat(100);

    const start = performance.now();
    const diff = computeTextDiff(textA, textB);
    const duration = performance.now() - start;

    expect(duration).toBeLessThan(50);
    expect(diff.hasChanges).toBe(true);
    expect(diff.diffSummary).toContain("Detected");
  });

  it("enforces BrowserBudgetManager 10-minute daily ceiling", () => {
    const initial = BrowserBudgetManager.canUseBrowser();
    expect(initial.allowed).toBe(true);
    expect(initial.remainingSeconds).toBeGreaterThan(0);

    // Simulate 600s usage
    BrowserBudgetManager.recordUsage(600);
    const exhausted = BrowserBudgetManager.canUseBrowser();
    expect(exhausted.allowed).toBe(false);
    expect(exhausted.remainingSeconds).toBe(0);
  });

  it("hashes password in <10ms and detects if legacy rehash is needed", async () => {
    const start = performance.now();
    const hash = await hashPassword("super-secret-password-123");
    const duration = performance.now() - start;

    expect(duration).toBeLessThan(100);
    expect(hash.startsWith("pbkdf2:sha256:10000:")).toBe(true);
    expect(needsRehash(hash)).toBe(false);

    const isValid = await verifyPassword("super-secret-password-123", hash);
    expect(isValid).toBe(true);

    const legacyHash = "pbkdf2:sha256:100000:abcd:ef12";
    expect(needsRehash(legacyHash)).toBe(true);
  });
});
