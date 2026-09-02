import { db, schema } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { Report } from "@/lib/mock-data/types";
import { generateExecutiveReport } from "./ai/gemini";
import { getCompetitors } from "./competitors";
import { getChanges } from "./changes";
import { format, subDays } from "date-fns";
import { safeIsoString } from "@/lib/utils";

let memoryReports: Report[] = [];

export async function getReports(): Promise<Report[]> {
  if (db) {
    try {
      const records = await db.query.reports.findMany({
        orderBy: [desc(schema.reports.createdAt)],
      });
      if (records && records.length > 0) {
        return records.map((r) => ({
          id: r.id,
          title: r.title,
          period: (r.period as "weekly" | "monthly" | "custom") || "weekly",
          dateRangeLabel: r.dateRangeLabel,
          competitorsCount: r.competitorsCount ?? 0,
          changesCount: r.changesCount ?? 0,
          highImpactCount: r.highImpactCount ?? 0,
          executiveSummary: r.executiveSummary || "",
          sections: r.sections || [],
          createdAt: safeIsoString(r.createdAt),
        }));
      }
    } catch (err) {
      console.warn("DB query failed, using memory:", err);
    }
  }
  return memoryReports;
}

export async function getReportById(id: string): Promise<Report | null> {
  if (db) {
    try {
      const r = await db.query.reports.findFirst({
        where: eq(schema.reports.id, id),
      });
      if (r) {
        return {
          id: r.id,
          title: r.title,
          period: (r.period as "weekly" | "monthly" | "custom") || "weekly",
          dateRangeLabel: r.dateRangeLabel,
          competitorsCount: r.competitorsCount ?? 0,
          changesCount: r.changesCount ?? 0,
          highImpactCount: r.highImpactCount ?? 0,
          executiveSummary: r.executiveSummary || "",
          sections: r.sections || [],
          createdAt: safeIsoString(r.createdAt),
        };
      }
    } catch (err) {
      console.warn("DB query failed, using memory:", err);
    }
  }
  return memoryReports.find((r) => r.id === id) || null;
}

export async function createReport(
  period: "weekly" | "monthly" = "weekly",
): Promise<Report> {
  const dateRangeLabel = `${format(subDays(new Date(), period === "weekly" ? 7 : 30), "MMM d")} - ${format(new Date(), "MMM d, yyyy")}`;

  const allCompetitors = await getCompetitors();
  const allChanges = await getChanges();

  const competitorsList = allCompetitors.map((c) => ({
    name: c.name,
    industry: c.industry,
    changesCount: c.changesCount,
  }));

  const changesList = allChanges.slice(0, 10).map((c) => {
    const comp = allCompetitors.find((comp) => comp.id === c.competitorId);
    return {
      competitorName: comp?.name || "Competitor",
      title: c.title,
      type: c.type,
      impact: c.impact,
    };
  });

  const aiOutput = await generateExecutiveReport({
    dateRangeLabel,
    competitors: competitorsList,
    recentChanges: changesList,
  });

  const newReport: Report = {
    id: `report-${Date.now()}`,
    title: aiOutput.title,
    period,
    dateRangeLabel,
    competitorsCount: competitorsList.length,
    changesCount: changesList.length,
    highImpactCount: changesList.filter((c) => c.impact === "high").length,
    executiveSummary: aiOutput.executiveSummary,
    sections: {
      biggestChanges: aiOutput.biggestChanges,
      pricingMovement: aiOutput.pricingMovement,
      productMovement: aiOutput.productMovement,
      positioningTrends: aiOutput.positioningTrends,
      winners: aiOutput.winners,
      threats: aiOutput.threats,
      recommendedActions: aiOutput.recommendedActions,
    },
    createdAt: new Date().toISOString(),
  };

  if (db) {
    try {
      await db.insert(schema.reports).values({
        id: newReport.id,
        title: newReport.title,
        period: newReport.period,
        dateRangeLabel: newReport.dateRangeLabel,
        competitorsCount: newReport.competitorsCount,
        changesCount: newReport.changesCount,
        highImpactCount: newReport.highImpactCount,
        executiveSummary: newReport.executiveSummary,
        sections: newReport.sections,
        createdAt: new Date(),
      });
    } catch (err) {
      console.warn("DB insert failed, cached in memory:", err);
    }
  }

  memoryReports.unshift(newReport);
  return newReport;
}
