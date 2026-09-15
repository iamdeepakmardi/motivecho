import { describe, it, expect } from "vitest";
import { analyzeCompetitorChange, generateExecutiveReport } from "./gemini";

describe("AI Motive & Threat Intelligence Engine", () => {
  it("decodes pricing changes with high threat score and turnkey AE sales scripts", async () => {
    const result = await analyzeCompetitorChange({
      competitorName: "Acme Analytics",
      domain: "acme.com",
      pageType: "pricing",
      url: "https://acme.com/pricing",
      previousText: "Starter Plan: $29/mo\nIncludes 5 seats\nStandard email support",
      currentText: "Starter Plan: $49/mo\nIncludes 3 seats\nPriority chat support",
      addedLines: ["Starter Plan: $49/mo", "Includes 3 seats"],
      removedLines: ["Starter Plan: $29/mo", "Includes 5 seats"],
    });

    expect(result.isMeaningfulChange).toBe(true);
    expect(result.type).toBe("pricing");
    expect(result.impact).toBe("high");
    expect(result.threatScore).toBeGreaterThanOrEqual(80);
    expect(result.motiveDecoded).toBeDefined();
    expect(result.motiveDecoded.length).toBeGreaterThan(15);
    expect(result.salesCounterScript).toBeDefined();
    expect(result.salesCounterScript).toContain("Acme Analytics");
    expect(result.counterMove).toBeDefined();
  });

  it("decodes messaging shifts on homepages with positioning threat scores", async () => {
    const result = await analyzeCompetitorChange({
      competitorName: "WidgetCorp",
      domain: "widgetcorp.io",
      pageType: "homepage",
      url: "https://widgetcorp.io",
      previousText: "The simplest widget maker for small teams.",
      currentText: "Enterprise Autonomous Intelligence Platform for Fortune 500.",
      addedLines: ["Enterprise Autonomous Intelligence Platform for Fortune 500."],
      removedLines: ["The simplest widget maker for small teams."],
    });

    expect(result.isMeaningfulChange).toBe(true);
    expect(result.threatScore).toBeGreaterThanOrEqual(60);
    expect(result.motiveDecoded).toContain("WidgetCorp");
    expect(result.salesCounterScript).toBeDefined();
    expect(result.counterMove).toBeDefined();
  });

  it("generates executive intelligence briefs with category trends", async () => {
    const report = await generateExecutiveReport({
      dateRangeLabel: "Past 7 Days",
      competitors: [{ name: "CompetitorX", industry: "SaaS", changesCount: 4 }],
      recentChanges: [
        { competitorName: "CompetitorX", title: "Price Increase", type: "pricing", impact: "high" },
      ],
    });

    expect(report.title).toContain("Past 7 Days");
    expect(report.executiveSummary).toBeDefined();
    expect(report.biggestChanges.length).toBeGreaterThan(0);
    expect(report.recommendedActions.length).toBeGreaterThan(0);
  });
});
