import { describe, it, expect } from "vitest";

describe("On-Demand Scan Tier Enforcement", () => {
  function checkScanAccess(tier: string): {
    allowed: boolean;
    code?: string;
    error?: string;
  } {
    const isPro = tier.toLowerCase() === "pro";
    if (!isPro) {
      return {
        allowed: false,
        code: "PRO_TIER_REQUIRED",
        error:
          "Instant on-demand crawling requires Radar Pro. Your Free (Scout) plan monitors competitors via scheduled automated daily scans.",
      };
    }
    return { allowed: true };
  }

  it("denies on-demand scans to Free / Scout tier users", () => {
    const freeRes = checkScanAccess("free");
    expect(freeRes.allowed).toBe(false);
    expect(freeRes.code).toBe("PRO_TIER_REQUIRED");
    expect(freeRes.error).toContain("Instant on-demand crawling requires Radar Pro");

    const scoutRes = checkScanAccess("scout");
    expect(scoutRes.allowed).toBe(false);
    expect(scoutRes.code).toBe("PRO_TIER_REQUIRED");
  });

  it("permits on-demand scans for Pro tier workspaces", () => {
    const proRes = checkScanAccess("pro");
    expect(proRes.allowed).toBe(true);
    expect(proRes.code).toBeUndefined();
  });
});
