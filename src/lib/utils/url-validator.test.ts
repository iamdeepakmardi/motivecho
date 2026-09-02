import { describe, it, expect } from "vitest";
import {
  isForbiddenHost,
  validateCompetitorUrl,
  normalizeDomain,
} from "@/lib/utils/url-validator";

describe("isForbiddenHost", () => {
  it("blocks localhost and private IPs", () => {
    expect(isForbiddenHost("localhost")).toBe(true);
    expect(isForbiddenHost("127.0.0.1")).toBe(true);
    expect(isForbiddenHost("10.0.0.1")).toBe(true);
    expect(isForbiddenHost("192.168.1.1")).toBe(true);
    expect(isForbiddenHost("169.254.169.254")).toBe(true);
  });

  it("allows public domains", () => {
    expect(isForbiddenHost("stripe.com")).toBe(false);
    expect(isForbiddenHost("example.com")).toBe(false);
  });
});

describe("validateCompetitorUrl", () => {
  it("accepts valid paths on competitor domain", () => {
    const result = validateCompetitorUrl("/pricing", "stripe.com");
    expect(result.isValid).toBe(true);
    expect(result.normalizedUrl).toBe("https://stripe.com/pricing");
    expect(result.pageType).toBe("pricing");
  });

  it("rejects URLs on different domains", () => {
    const result = validateCompetitorUrl(
      "https://evil.com/pricing",
      "stripe.com",
    );
    expect(result.isValid).toBe(false);
  });

  it("rejects private/internal hosts", () => {
    const result = validateCompetitorUrl("http://127.0.0.1/admin", "127.0.0.1");
    expect(result.isValid).toBe(false);
  });
});

describe("normalizeDomain", () => {
  it("strips protocol and www", () => {
    expect(normalizeDomain("https://www.stripe.com/pricing")).toBe("stripe.com");
    expect(normalizeDomain("http://example.com")).toBe("example.com");
  });
});
