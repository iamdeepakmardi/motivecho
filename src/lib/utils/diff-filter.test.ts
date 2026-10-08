import { describe, it, expect } from "vitest";
import { computeFilteredDiff, extractCounters } from "./diff-filter";

describe("diff-filter noise suppression", () => {
  it("extracts counter numbers correctly", () => {
    const text = "Trusted by 50K users and 2M teams worldwide";
    const nums = extractCounters(text);
    expect(nums).toEqual([50000, 2000000]);
  });

  it("suppresses minor user counter fluctuations under 20% delta", () => {
    const prev = "Trusted by 50,000 users across 120 countries.";
    const curr = "Trusted by 52,000 users across 120 countries.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.suppressionReason).toContain("Counter-only change");
  });

  it("triggers meaningful diff when pricing terms change even if text is 99% identical", () => {
    const prev =
      "Welcome to our enterprise cloud analytics platform. Our starter plan costs $29/month with unlimited access.";
    const curr =
      "Welcome to our enterprise cloud analytics platform. Our starter plan costs $49/month with unlimited access.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(true);
    expect(result.isHighIntent).toBe(true);
  });

  it("suppresses high Jaccard similarity flux without high-intent keywords", () => {
    const baseWords = Array.from({ length: 80 }, (_, i) => `item${i}`).join(
      " ",
    );
    const prev = `${baseWords} alpha`;
    const curr = `${baseWords} beta`;
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.suppressionReason).toContain("High Jaccard similarity");
  });

  it("suppresses structural URL / version hash changes", () => {
    const prev = "https://cdn.example.com/assets/bundle-v1.0.2.js";
    const curr = "https://cdn.example.com/assets/bundle-v1.0.3.js";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
  });

  it("never generates a change on the first crawl of a page (baseline capture)", () => {
    const curr =
      "Welcome to Stripe. Financial infrastructure for the internet. Start now or contact sales. Pricing starts at $29/month.";
    // With undefined previousText
    const resultUndefined = computeFilteredDiff(undefined, curr);
    expect(resultUndefined.hasMeaningfulChange).toBe(false);
    expect(resultUndefined.addedLines).toHaveLength(0);
    expect(resultUndefined.suppressionReason).toContain(
      "Initial baseline crawl",
    );

    // With null previousText
    const resultNull = computeFilteredDiff(null, curr);
    expect(resultNull.hasMeaningfulChange).toBe(false);
    expect(resultNull.addedLines).toHaveLength(0);
    expect(resultNull.suppressionReason).toContain("Initial baseline crawl");

    // With empty string previousText
    const resultEmpty = computeFilteredDiff("", curr);
    expect(resultEmpty.hasMeaningfulChange).toBe(false);
    expect(resultEmpty.addedLines).toHaveLength(0);
  });

  it("suppresses ephemeral hashed CSS classes and build ID lines", () => {
    const prev = "css-a1b2c3d4e5f6\nMain product headline unchanged.";
    const curr = "css-f9e8d7c6b5a4\nMain product headline unchanged.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
  });

  it("suppresses ISO 8601 timestamps and rotating date tokens", () => {
    const prev =
      "2026-09-18T12:00:00Z\nConsistent service offerings for enterprise clients.";
    const curr =
      "2026-09-19T05:38:05Z\nConsistent service offerings for enterprise clients.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
  });

  it("suppresses copyright year shifts in footers", () => {
    const prev =
      "© 2024 Acme Corporation. All rights reserved.\nCore platform features remain solid.";
    const curr =
      "© 2025 Acme Corporation. All rights reserved.\nCore platform features remain solid.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
  });

  it("suppresses relative timestamps like 'updated 5 minutes ago'", () => {
    const prev = "Updated 2 hours ago\nLeading database observability tooling.";
    const curr = "Updated 5 hours ago\nLeading database observability tooling.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
  });

  it("suppresses leaked cookie consent and GDPR boilerplate lines", () => {
    const prev =
      "We use cookies to improve your browsing experience. By continuing to browse you accept our cookie policy.\nPlatform description remains unchanged.";
    const curr =
      "By continuing to browse this site you consent to our use of cookies and privacy policy.\nPlatform description remains unchanged.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
  });

  it("suppresses raw session UUIDs and nonce strings", () => {
    const prev =
      "4a8b7f20-91c3-4d62-8b43-982348572019\nVerified developer infrastructure.";
    const curr =
      "e5192bc8-0428-4033-91f9-90d1f3bce72a\nVerified developer infrastructure.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
  });

  it("preserves high-intent pricing changes even when accompanied by copyright or timestamp lines", () => {
    const prev =
      "© 2025 Acme Corporation.\nOur starter tier starts at $29/month.";
    const curr =
      "© 2026 Acme Corporation.\nOur starter tier starts at $49/month.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(true);
    expect(result.isHighIntent).toBe(true);
    expect(result.addedLines.some((l) => l.includes("$49/month"))).toBe(true);
  });

  it("triggers meaningful change on feature launches and integration additions even if text is 99% identical", () => {
    const baseWords = Array.from({ length: 90 }, (_, i) => `section${i}`).join(
      " ",
    );
    const prev = `${baseWords}\nStandard data pipeline platform.`;
    const curr = `${baseWords}\nAnnouncing our new native Snowflake integration and real-time streaming capability.`;
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(true);
    expect(result.isHighIntent).toBe(true);
    expect(
      result.addedLines.some((l) => l.includes("Snowflake integration")),
    ).toBe(true);
  });

  it("triggers meaningful change on enterprise security gates like SSO, SCIM, and SOC2", () => {
    const prev =
      "Built for modern organizations of all sizes.\nContact sales for details.";
    const curr =
      "Built for modern organizations of all sizes.\nNow introducing enterprise SSO, SCIM provisioning, and SOC2 compliance.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(true);
    expect(result.isHighIntent).toBe(true);
  });

  it("suppresses diffs when only internal spa_fingerprint metadata markers change or exist", () => {
    const prev =
      "Acme Cloud Pricing starts at $49/month.\n[spa_fingerprint:a1b2c3d4]";
    const curr =
      "Acme Cloud Pricing starts at $49/month.\n[spa_fingerprint:e5f6g7h8]";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
  });

  it("strictly suppresses volatile lines even when they contain high-intent keywords like free or enterprise", () => {
    const prev =
      "We use cookies to ensure you get the best free enterprise features and pro capabilities.\nUnchanged core platform description.";
    const curr =
      "Consent to our use of cookies so we can deliver optimal free enterprise features and pro capabilities.\nUnchanged core platform description.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.addedLines).toHaveLength(0);
    expect(result.removedLines).toHaveLength(0);
  });

  it("suppresses standalone [METRIC_COUNTER] tokens as volatile lines", () => {
    const prev =
      "Modern platform overview.\n[METRIC_COUNTER]";
    const curr =
      "Modern platform overview.\n[METRIC_COUNTER] [METRIC_COUNTER]";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
  });

  it("suppresses leaked font-face declarations and base64 font CSS as volatile lines", () => {
    const prev = "PostHog Product Analytics platform description.";
    const curr =
      "PostHog Product Analytics platform description.\n@font-face{font-display:swap;font-family:Source Code Pro;font-style:normal;font-weight:400;src:url(data:font/woff2;base64,d09GMgABAAAAAGaMABMAAAAA)}";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.addedLines).toHaveLength(0);
  });

  it("suppresses Next.js RSC stream payload buildId scripts as volatile lines", () => {
    const prev = "Bolna Voice AI platform description.";
    const curr =
      'Bolna Voice AI platform description.\nself.__next_f.push([1,"0:[\\"$\\",\\"buildId\\":\\"4Gugvvi4BzccRwBqBImQ9\\"]"])';
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.addedLines).toHaveLength(0);
  });

  it("suppresses client-side hydration crashes as volatile lines", () => {
    const prev = "Contact Bolna AI - Get in touch with our Voice AI team";
    const curr =
      "Application error: a client-side exception has occurred (see the browser console for more information).";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.addedLines).toHaveLength(0);
  });

  it("suppresses crash recovery when previousText was the client crash screen", () => {
    const prev =
      "Application error: a client-side exception has occurred (see the browser console for more information).";
    const curr =
      "Bolna Voice AI Pricing – Volume-based plans, pay-as-you-go, enterprise options for production workloads.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.suppressionReason).toContain("Recovery from client-side runtime error");
  });

  it("suppresses multi-region geo-IP translation flapping (Dutch vs English)", () => {
    const prev =
      "Pricing & Fees Standard Access a complete payments platform with simple, pay-as-you-go pricing.";
    const curr =
      "Tarieven en kosten Standaard Maak gebruik van een compleet betaalplatform met eenvoudige pay-as-you-go-tarieven.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.suppressionReason).toContain("Multi-region geo-IP translation flapping");
  });

  it("suppresses multi-region geo-IP translation flapping (Japanese vs English)", () => {
    const prev =
      "Stripe | Financial Infrastructure to Grow Your Revenue Global GDP running on Stripe.";
    const curr =
      "Stripe | 収益向上のための金融インフラ Stripe 上の決済額が全世界の GDP に占める割合。";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.suppressionReason).toContain("Multi-region geo-IP translation flapping");
  });

  it("suppresses typography and punctuation A/B flapping (em-dash vs en-dash)", () => {
    const prev =
      "Global financial services and implement custom revenue models – from your first transaction onwards.";
    const curr =
      "Global financial services, and implement custom revenue models—from your first transaction onwards.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.addedLines).toHaveLength(0);
    expect(result.removedLines).toHaveLength(0);
  });

  it("suppresses leaked CSS rules, Tailwind tokens, and style class definitions", () => {
    const prev = "Financial infrastructure to grow your revenue.";
    const curr =
      "Financial infrastructure to grow your revenue.\n:root,[data-radix-toast-viewport]{--viewport-padding:25px}\n.theme--LegacyDark,.theme--LegacyLight{--fontFamily:Camphor,\"Open Sans\";font-size:14px;}";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.addedLines).toHaveLength(0);
  });

  it("suppresses leaked SVG path vectors and rotating logo carousel paths", () => {
    const prev = "Trusted by leading high-growth technology companies.";
    const curr =
      "Trusted by leading high-growth technology companies.\n<path fill=\"var(--customerLogoColor, #0052ff)\" d=\"M65.83 17.64c-4109 0-7.32 3118-7.32 7293 0 4174\"/>";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.addedLines).toHaveLength(0);
  });

  it("suppresses truncated or leaked HTML tags (e.g. A/B nav link flipping)", () => {
    const prev = "Changelog and recent product announcements.";
    const curr =
      "Changelog and recent product announcements.\n<a class=\"RefreshedNavItem__link\" href=\"/blog\" data-js-controller=\"Analytics\"";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.addedLines).toHaveLength(0);
  });

  it("suppresses dynamic marketing update counters and adjectives", () => {
    const prev =
      "Changelog product releases.\n14 show-stopping updates across analytics and infrastructure.";
    const curr =
      "Changelog product releases.\n21 spectacular updates across analytics and infrastructure.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.addedLines).toHaveLength(0);
    expect(result.removedLines).toHaveLength(0);
  });

  it("suppresses bespoke cookie banners and in-house privacy notices", () => {
    const prev = "PostHog open source product analytics platform.";
    const curr =
      "PostHog open source product analytics platform.\nLegally-required cookie banner\nPostHog.com doesn't use third-party cookies, only a single in-house cookie.\nNo data is sent to a third party. (Ursula von der Leyen would be so proud.)";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
    expect(result.addedLines).toHaveLength(0);
  });
});

