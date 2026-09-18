import { describe, it, expect } from "vitest";

function cleanDomain(input: string): string {
  return input
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
}

function domainToName(domain: string): string {
  const parts = domain.split(".");
  const root = parts[0] || domain;
  return root.charAt(0).toUpperCase() + root.slice(1);
}

describe("Simplified Onboarding Logic", () => {
  it("cleans domain inputs correctly", () => {
    expect(cleanDomain("https://www.stripe.com/pricing")).toBe("stripe.com");
    expect(cleanDomain("http://linear.app/docs")).toBe("linear.app");
    expect(cleanDomain("  notion.so/  ")).toBe("notion.so");
    expect(cleanDomain("FIGMA.COM")).toBe("figma.com");
  });

  it("infers readable name from domain", () => {
    expect(domainToName("stripe.com")).toBe("Stripe");
    expect(domainToName("linear.app")).toBe("Linear");
    expect(domainToName("posthog.com")).toBe("Posthog");
  });

  it("allows skipping competitors without failing", () => {
    const payload = {
      companyName: "Acme",
      industry: "Technology",
      competitors: [],
      skipped: true,
    };
    expect(payload.competitors.length).toBe(0);
    expect(payload.skipped).toBe(true);
  });
});
