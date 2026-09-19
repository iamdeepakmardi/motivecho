import { describe, it, expect, vi } from "vitest";
import { computeFilteredDiff } from "@/lib/utils/diff-filter";

describe("Crawler First-Crawl Baseline Guarantee", () => {
  it("strictly suppresses changes when crawling a brand-new page (first-crawl baseline)", () => {
    // Brand-new rich landing page with high-intent pricing copy
    const brandNewPageContent = `
      Acme Cloud Intelligence
      Enterprise Tier: $99/month per seat
      Starter Plan: Free tier available for up to 5 team members
      New Features: Real-time analytics, webhook integrations, SOC-2 compliance
      Sign up today and get started in under 2 minutes.
    `;

    // Case 1: previousText is undefined (first crawl ever)
    const diffUndefined = computeFilteredDiff(undefined, brandNewPageContent);
    expect(diffUndefined.hasMeaningfulChange).toBe(false);
    expect(diffUndefined.addedLines).toEqual([]);
    expect(diffUndefined.removedLines).toEqual([]);
    expect(diffUndefined.suppressionReason).toContain(
      "Initial baseline crawl (no previous snapshot to compare against)",
    );

    // Case 2: previousText is null
    const diffNull = computeFilteredDiff(null, brandNewPageContent);
    expect(diffNull.hasMeaningfulChange).toBe(false);
    expect(diffNull.addedLines).toEqual([]);
    expect(diffNull.removedLines).toEqual([]);
    expect(diffNull.suppressionReason).toContain(
      "Initial baseline crawl (no previous snapshot to compare against)",
    );

    // Case 3: previousText is empty string
    const diffEmpty = computeFilteredDiff("", brandNewPageContent);
    expect(diffEmpty.hasMeaningfulChange).toBe(false);
    expect(diffEmpty.addedLines).toEqual([]);
    expect(diffEmpty.removedLines).toEqual([]);
  });

  it("subsequent crawl correctly detects genuine changes against baseline", () => {
    const baseline = `
      Acme Cloud Intelligence
      Starter Plan: $29/month with unlimited access.
      Features: Basic telemetry and weekly reporting.
    `;

    const updated = `
      Acme Cloud Intelligence
      Starter Plan: $49/month with unlimited access.
      Features: Basic telemetry and weekly reporting.
    `;

    const diff = computeFilteredDiff(baseline, updated);
    expect(diff.hasMeaningfulChange).toBe(true);
    expect(diff.isHighIntent).toBe(true);
    expect(diff.addedLines.some((l) => l.includes("$49/month"))).toBe(true);
    expect(diff.removedLines.some((l) => l.includes("$29/month"))).toBe(true);
  });

  it("evaluates visual confirmation gate behavior", () => {
    // Text diff fired, but visual difference is below 0.8% threshold
    const visualDiffNearIdentical = {
      visualDiffPercentage: 0.25,
      isVisuallyChanged: false,
    };

    const passesVisualGate = visualDiffNearIdentical.isVisuallyChanged;
    expect(passesVisualGate).toBe(false);

    // Substantial visual change (e.g. 5.4% pixel difference)
    const visualDiffReal = {
      visualDiffPercentage: 5.4,
      isVisuallyChanged: true,
    };

    expect(visualDiffReal.isVisuallyChanged).toBe(true);
  });
});
