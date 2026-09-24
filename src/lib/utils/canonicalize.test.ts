import { describe, it, expect } from "vitest";
import {
  canonicalizeDomain,
  formatDomainName,
  getStandardPageUrl,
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
