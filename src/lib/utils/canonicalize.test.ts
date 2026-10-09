import { describe, it, expect } from "vitest";
import {
  canonicalizeDomain,
  formatDomainName,
  getStandardPageUrl,
  normalizePageUrl,
  extractDomainAndPath,
  validateCandidateUrl,
  validateSitemapUrl,
} from "./canonicalize";

describe("canonicalizeDomain", () => {
  it("strips https, http, www, and paths", () => {
    expect(canonicalizeDomain("https://www.stripe.com/pricing")).toBe(
      "stripe.com",
    );
    expect(canonicalizeDomain("http://WWW.NOTION.SO/features/")).toBe(
      "notion.so",
    );
    expect(canonicalizeDomain("linear.app/changelog?ref=twitter")).toBe(
      "linear.app",
    );
    expect(canonicalizeDomain("  https://sub.domain.co.uk:8080/path  ")).toBe(
      "sub.domain.co.uk",
    );
  });

  it("handles empty or whitespace inputs gracefully", () => {
    expect(canonicalizeDomain("")).toBe("");
    expect(canonicalizeDomain("   ")).toBe("");
  });
});

describe("extractDomainAndPath", () => {
  it("extracts canonical domain and path correctly", () => {
    expect(
      extractDomainAndPath("https://linear.app/blog/some-post?ref=tw"),
    ).toEqual({
      canonicalDomain: "linear.app",
      pathname: "/blog/some-post",
      fullUrl: "https://linear.app/blog/some-post",
    });

    expect(extractDomainAndPath("stripe.com")).toEqual({
      canonicalDomain: "stripe.com",
      pathname: "/",
      fullUrl: "https://stripe.com",
    });

    expect(extractDomainAndPath("https://www.notion.so/pricing/")).toEqual({
      canonicalDomain: "notion.so",
      pathname: "/pricing",
      fullUrl: "https://notion.so/pricing",
    });
  });
});

describe("normalizePageUrl", () => {
  it("strips trailing slashes, www, and tracking query params", () => {
    expect(
      normalizePageUrl(
        "https://www.stripe.com/pricing/?utm_source=google&ref=hn",
      ),
    ).toBe("https://stripe.com/pricing");

    expect(
      normalizePageUrl(
        "http://linear.app/releases/2026-03/?gclid=12345#overview",
      ),
    ).toBe("https://linear.app/releases/2026-03");

    expect(normalizePageUrl("https://notion.so/")).toBe("https://notion.so");
  });

  it("preserves legitimate query parameters like plan or tab", () => {
    expect(
      normalizePageUrl(
        "https://example.com/pricing?tab=enterprise&utm_source=twitter",
      ),
    ).toBe("https://example.com/pricing?tab=enterprise");
  });
});

describe("validateCandidateUrl", () => {
  it("accepts valid website and page URLs", () => {
    expect(validateCandidateUrl("https://stripe.com/pricing").isValid).toBe(
      true,
    );
    expect(validateCandidateUrl("linear.app").isValid).toBe(true);
    expect(validateCandidateUrl("http://notion.so/features").isValid).toBe(
      true,
    );
  });

  it("rejects non-HTTP protocols", () => {
    expect(validateCandidateUrl("javascript:alert(1)").isValid).toBe(false);
    expect(validateCandidateUrl("ftp://example.com/file").isValid).toBe(false);
    expect(validateCandidateUrl("data:text/html,<h1>hi</h1>").isValid).toBe(
      false,
    );
  });

  it("rejects non-HTML static resource extensions", () => {
    expect(
      validateCandidateUrl("https://example.com/whitepaper.pdf").isValid,
    ).toBe(false);
    expect(
      validateCandidateUrl("https://example.com/assets/logo.png").isValid,
    ).toBe(false);
    expect(
      validateCandidateUrl("https://example.com/download.zip").isValid,
    ).toBe(false);
    expect(validateCandidateUrl("https://example.com/data.json").isValid).toBe(
      false,
    );
  });

  it("rejects empty or invalid domain names without a dot", () => {
    expect(validateCandidateUrl("").isValid).toBe(false);
    expect(validateCandidateUrl("localhost").isValid).toBe(false);
    expect(validateCandidateUrl("nodotdomain").isValid).toBe(false);
  });

  it("rejects private IPs, loopbacks, and cloud metadata endpoints (SSRF guard)", () => {
    // Loopback IPv4
    expect(validateCandidateUrl("http://127.0.0.1/admin").isValid).toBe(false);
    expect(validateCandidateUrl("127.0.0.1").isValid).toBe(false);
    expect(validateCandidateUrl("http://127.1.2.3").isValid).toBe(false);

    // Cloud metadata (AWS, GCP, Azure)
    expect(
      validateCandidateUrl("http://169.254.169.254/latest/meta-data").isValid,
    ).toBe(false);
    expect(
      validateCandidateUrl("http://metadata.google.internal/computeMetadata/v1")
        .isValid,
    ).toBe(false);

    // Private IPv4 ranges (RFC 1918)
    expect(validateCandidateUrl("http://10.0.0.1/dashboard").isValid).toBe(
      false,
    );
    expect(validateCandidateUrl("http://192.168.1.1/router").isValid).toBe(
      false,
    );
    expect(validateCandidateUrl("http://172.16.0.100").isValid).toBe(false);
    expect(validateCandidateUrl("http://172.31.255.255").isValid).toBe(false);

    // IPv6 loopback
    expect(validateCandidateUrl("http://[::1]:8080").isValid).toBe(false);

    // IPv6 ULA and mapped addresses
    expect(validateCandidateUrl("http://[fc00::1]").isValid).toBe(false);
    expect(validateCandidateUrl("http://[::ffff:127.0.0.1]").isValid).toBe(false);
    expect(validateCandidateUrl("http://[::ffff:7f00:1]").isValid).toBe(false);

    // Internal domains
    expect(validateCandidateUrl("http://intranet.local").isValid).toBe(false);
    expect(validateCandidateUrl("http://service.internal").isValid).toBe(false);
  });

  it("does not falsely block legitimate public domains starting with fc or fd (e.g. fda.gov, fcc.gov)", () => {
    expect(validateCandidateUrl("https://fda.gov").isValid).toBe(true);
    expect(validateCandidateUrl("https://fcc.gov").isValid).toBe(true);
    expect(validateCandidateUrl("https://fdic.gov").isValid).toBe(true);
  });
});

describe("validateSitemapUrl", () => {
  it("accepts valid XML and text sitemaps", () => {
    expect(
      validateSitemapUrl("https://cloudflare.com/sitemap.xml").isValid,
    ).toBe(true);
    expect(validateSitemapUrl("https://stripe.com/sitemap.xml").isValid).toBe(
      true,
    );
    expect(
      validateSitemapUrl("https://example.com/sitemap_index.xml.gz").isValid,
    ).toBe(true);
    expect(validateSitemapUrl("https://example.com/sitemap.txt").isValid).toBe(
      true,
    );
    expect(validateSitemapUrl("https://example.com/sitemap").isValid).toBe(
      true,
    );
  });

  it("rejects dangerous or executable files", () => {
    expect(validateSitemapUrl("https://example.com/script.js").isValid).toBe(
      false,
    );
    expect(validateSitemapUrl("https://example.com/malware.exe").isValid).toBe(
      false,
    );
    expect(validateSitemapUrl("https://example.com/archive.zip").isValid).toBe(
      false,
    );
  });

  it("blocks private IPs and cloud metadata endpoints (SSRF guard)", () => {
    expect(
      validateSitemapUrl("http://169.254.169.254/latest/meta-data").isValid,
    ).toBe(false);
    expect(validateSitemapUrl("http://127.0.0.1/sitemap.xml").isValid).toBe(
      false,
    );
    expect(
      validateSitemapUrl("http://localhost:3000/sitemap.xml").isValid,
    ).toBe(false);
    expect(
      validateSitemapUrl("http://metadata.google.internal/sitemap.xml").isValid,
    ).toBe(false);
  });
});

describe("formatDomainName", () => {
  it("formats domain into human-friendly capitalized name", () => {
    expect(formatDomainName("stripe.com")).toBe("Stripe");
    expect(formatDomainName("supabase.com")).toBe("Supabase");
    expect(formatDomainName("linear.app")).toBe("Linear");
  });
});

describe("getStandardPageUrl", () => {
  it("generates standard canonical URLs for page types", () => {
    expect(getStandardPageUrl("stripe.com", "pricing")).toBe(
      "https://stripe.com/pricing",
    );
    expect(getStandardPageUrl("stripe.com", "changelog")).toBe(
      "https://stripe.com/changelog",
    );
    expect(getStandardPageUrl("stripe.com", "homepage")).toBe(
      "https://stripe.com",
    );
  });
});
