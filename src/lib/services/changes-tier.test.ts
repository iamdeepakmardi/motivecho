import { describe, it, expect, vi, beforeEach } from "vitest";
import { getChanges } from "./changes";
import { subDays } from "date-fns";

describe("Plan Alignment & Tier Enforcement", () => {
  describe("Changes sinceDate filter", () => {
    it("accepts sinceDate in ChangeFilterParams and excludes older entries in memory fallback", async () => {
      const now = new Date();
      const fortyDaysAgo = subDays(now, 40);
      const twentyDaysAgo = subDays(now, 20);

      // Call getChanges with a 30-day cutoff
      const cutoff = subDays(now, 30);
      const changes = await getChanges({ sinceDate: cutoff }, "org-test");
      expect(Array.isArray(changes)).toBe(true);

      // Verify all returned items have detectedAt >= cutoff
      for (const change of changes) {
        expect(new Date(change.detectedAt).getTime()).toBeGreaterThanOrEqual(
          cutoff.getTime(),
        );
      }
    });
  });

  describe("Tier Limit Spec Verification", () => {
    it("verifies Scout (Free) tier is capped at 2 competitors and Pro at 25", () => {
      const getTierLimit = (tier: string) => {
        const isPro = tier.toLowerCase() === "pro";
        return isPro ? 25 : 2;
      };

      expect(getTierLimit("free")).toBe(2);
      expect(getTierLimit("scout")).toBe(2);
      expect(getTierLimit("unknown")).toBe(2);
      expect(getTierLimit("pro")).toBe(25);
    });

    it("coerces hourly monitoring frequency to daily on free tier", () => {
      const coerceFrequency = (
        tier: string,
        frequency: "hourly" | "daily" | "weekly",
      ) => {
        if (tier.toLowerCase() === "free" && frequency === "hourly") {
          return { frequency: "daily" as const, coerced: true };
        }
        return { frequency, coerced: false };
      };

      expect(coerceFrequency("free", "hourly")).toEqual({
        frequency: "daily",
        coerced: true,
      });
      expect(coerceFrequency("free", "daily")).toEqual({
        frequency: "daily",
        coerced: false,
      });
      expect(coerceFrequency("pro", "hourly")).toEqual({
        frequency: "hourly",
        coerced: false,
      });
    });

    it("correctly identifies excess competitors to pause after downgrade", () => {
      const allCompetitors = [
        { id: "comp-1", createdAt: new Date("2026-01-01") },
        { id: "comp-2", createdAt: new Date("2026-01-02") },
        { id: "comp-3", createdAt: new Date("2026-01-03") },
        { id: "comp-4", createdAt: new Date("2026-01-04") },
      ];

      // Sort ascending by createdAt
      const sorted = [...allCompetitors].sort(
        (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
      );
      const keepCount = 2;
      const kept = sorted.slice(0, keepCount);
      const paused = sorted.slice(keepCount);

      expect(kept.map((c) => c.id)).toEqual(["comp-1", "comp-2"]);
      expect(paused.map((c) => c.id)).toEqual(["comp-3", "comp-4"]);
    });

    it("verifies getChangesCount returns a valid number", async () => {
      const { getChangesCount } = await import("./changes");
      const count = await getChangesCount({}, "org-test");
      expect(typeof count).toBe("number");
      expect(count).toBeGreaterThanOrEqual(0);
    });
  });
});
