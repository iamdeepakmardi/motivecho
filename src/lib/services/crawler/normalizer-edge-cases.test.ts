/**
 * normalizer-edge-cases.test.ts
 *
 * Regression tests for Phase 2 phantom-diff elimination.
 * Each test maps to a specific block in the Phase 2 implementation plan.
 */
import { describe, it, expect } from "vitest";
import { normalizeHtml } from "./normalizer";

// ---------------------------------------------------------------------------
// Block 1A — JSON-LD / OG meta / link stripping
// ---------------------------------------------------------------------------
describe("Block 1A — Metadata / SEO tag stripping", () => {
  it("strips <script type='application/ld+json'> blocks entirely", () => {
    const html = `<html><body>
      <script type="application/ld+json">{"@context":"https://schema.org","dateModified":"2026-09-17"}</script>
      <h1>Product Page</h1>
    </body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).not.toContain("dateModified");
    expect(result.cleanText).not.toContain("schema.org");
    expect(result.cleanText).toContain("Product Page");
  });

  it("strips OG meta tags with CDN cache tokens", () => {
    const html = `<html><head>
      <meta property="og:image" content="https://cdn.example.com/img.png?v=abc123">
      <meta name="og:description" content="A great product">
    </head><body><h1>Hero</h1></body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).not.toContain("cdn.example.com");
    expect(result.cleanText).not.toContain("A great product");
  });

  it("strips canonical, preload, prefetch, and hreflang link tags", () => {
    const html = `<html><head>
      <link rel="canonical" href="https://example.com/page">
      <link rel="alternate" hreflang="en-GB" href="https://example.com/gb/page">
      <link rel="preload" href="/fonts/Inter.woff2" as="font">
      <link rel="prefetch" href="/next-page">
      <link rel="dns-prefetch" href="//cdn.example.com">
    </head><body><h1>Content</h1></body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).not.toContain("canonical");
    expect(result.cleanText).not.toContain("hreflang");
    expect(result.cleanText).not.toContain("Inter.woff2");
  });
});

// ---------------------------------------------------------------------------
// Block 1B — Volatile attribute stripping
// ---------------------------------------------------------------------------
describe("Block 1B — Volatile attribute stripping", () => {
  it("strips nonce attributes from script/style elements", () => {
    const html = `<html><body>
      <div nonce="random-csp-value-xyz">Content</div>
      <h1>Title</h1>
    </body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).not.toContain("random-csp-value-xyz");
    expect(result.cleanText).not.toContain("nonce=");
  });

  it("strips Radix UI and headlessui volatile id attributes", () => {
    const html = `<html><body>
      <div id="radix-:r3a:" role="dialog">Dialog content</div>
      <div id="headlessui-panel-1">Panel</div>
      <h1>App</h1>
    </body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).not.toContain("radix-:r3a:");
    expect(result.cleanText).not.toContain("headlessui-panel-1");
  });

  it("strips inline animation/transition style attributes", () => {
    const html = `<html><body>
      <div style="animation: fadeIn 0.3s ease; opacity: 1; transform: translateY(0)">Animated</div>
      <h1>Stable</h1>
    </body></html>`;
    const result = normalizeHtml(html);
    // The style attribute value should be stripped but element/text preserved
    expect(result.cleanText).not.toContain("fadeIn");
    expect(result.cleanText).not.toContain("translateY");
  });
});

// ---------------------------------------------------------------------------
// Block 1C — Unicode normalization
// ---------------------------------------------------------------------------
describe("Block 1C — Unicode normalization", () => {
  it("strips zero-width spaces so identical text hashes identically", () => {
    const htmlWithZws = `<html><body><h1>Hello\u200BWorld</h1></body></html>`;
    const htmlClean = `<html><body><h1>HelloWorld</h1></body></html>`;
    const r1 = normalizeHtml(htmlWithZws);
    const r2 = normalizeHtml(htmlClean);
    expect(r1.sha256Hash).toBe(r2.sha256Hash);
  });

  it("strips soft hyphens that cause hash divergence in marketing copy", () => {
    const htmlWithShy = `<html><body><p>super\u00ADfast analytics</p></body></html>`;
    const htmlClean = `<html><body><p>superfast analytics</p></body></html>`;
    const r1 = normalizeHtml(htmlWithShy);
    const r2 = normalizeHtml(htmlClean);
    expect(r1.sha256Hash).toBe(r2.sha256Hash);
  });

  it("replaces non-breaking spaces with regular spaces", () => {
    const html = `<html><body><p>Price:\u00A0$99/mo</p></body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).toContain("Price: $99/mo");
  });
});

// ---------------------------------------------------------------------------
// Block 1D — Expanded HTML entity decoding
// ---------------------------------------------------------------------------
describe("Block 1D — Expanded HTML entity decoding", () => {
  it("decodes &thinsp; and &#8201; to a space", () => {
    const html = `<html><body><p>Plans&thinsp;&amp;&thinsp;Pricing</p></body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).toContain("Plans & Pricing");
  });

  it("decodes &mdash; to an em dash", () => {
    const html = `<html><body><p>The fastest&mdash;and smartest</p></body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).toContain("The fastest—and smartest");
  });

  it("decodes &trade; and &reg; symbols", () => {
    const html = `<html><body><p>Acme&trade; and Acme&reg;</p></body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).toContain("Acme™ and Acme®");
  });

  it("decodes numeric decimal entities (&#8212; → em dash)", () => {
    const html = `<html><body><p>AI&#8212;Powered</p></body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).toContain("AI—Powered");
  });

  it("decodes hex entities (&#x2019; → right single quote)", () => {
    const html = `<html><body><p>It&#x2019;s fast</p></body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).toContain("It\u2019s fast");
  });
});

// ---------------------------------------------------------------------------
// Block 1E — Extended timestamp and counter pattern stripping
// ---------------------------------------------------------------------------
describe("Block 1E — Extended timestamp and counter pattern stripping", () => {
  it("strips quarter-year labels like Q3 2026", () => {
    const html = `<html><body><p>Q3 2026 Roadmap</p></body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).not.toContain("Q3 2026");
  });

  it("strips month-year labels like September 2026", () => {
    const html = `<html><body><p>Last updated: September 2026</p></body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).not.toContain("September 2026");
  });

  it("strips version strings like v2.1.0", () => {
    const html = `<html><body><p>Release v2.1.0 is live</p></body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).not.toContain("v2.1.0");
  });

  it("strips 'Join X teams' social proof counters", () => {
    const html = `<html><body><p>Join 50,000+ teams today</p></body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).not.toContain("50,000");
  });
});

// ---------------------------------------------------------------------------
// Number normalization — digit group separator normalization
// ---------------------------------------------------------------------------
describe("Number normalization — digit separator", () => {
  it("produces the same hash for 10,000 (en-US) and 10.000 (de-DE)", () => {
    const htmlUS = `<html><body><p>Over 10,000 users</p></body></html>`;
    const htmlDE = `<html><body><p>Over 10.000 users</p></body></html>`;
    const rUS = normalizeHtml(htmlUS);
    const rDE = normalizeHtml(htmlDE);
    expect(rUS.sha256Hash).toBe(rDE.sha256Hash);
  });

  it("normalizes 1,234,567 and 1.234.567 to the same token", () => {
    const htmlA = `<html><body><p>1,234,567 requests served</p></body></html>`;
    const htmlB = `<html><body><p>1.234.567 requests served</p></body></html>`;
    const rA = normalizeHtml(htmlA);
    const rB = normalizeHtml(htmlB);
    expect(rA.sha256Hash).toBe(rB.sha256Hash);
  });
});

// ---------------------------------------------------------------------------
// Layer 3 — Third-party widget stripping
// ---------------------------------------------------------------------------
describe("Layer 3 — Third-party widget element stripping", () => {
  it("strips Zendesk and Tidio widget elements", () => {
    const html = `<html><body>
      <div class="zendesk-chat-widget">Chat with us!</div>
      <div class="tidio-support">Support</div>
      <h1>Main Content</h1>
    </body></html>`;
    const result = normalizeHtml(html);
    expect(result.cleanText).not.toContain("Chat with us!");
    expect(result.cleanText).toContain("Main Content");
  });
});
