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
    const baseWords = Array.from({ length: 80 }, (_, i) => `item${i}`).join(" ");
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
    expect(resultUndefined.suppressionReason).toContain("Initial baseline crawl");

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
    const prev = "2026-09-18T12:00:00Z\nConsistent service offerings for enterprise clients.";
    const curr = "2026-09-19T05:38:05Z\nConsistent service offerings for enterprise clients.";
    const result = computeFilteredDiff(prev, curr);
    expect(result.hasMeaningfulChange).toBe(false);
  });
});
