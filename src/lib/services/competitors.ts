import { db, schema } from "@/lib/db";
import { eq, desc, and } from "drizzle-orm";
import { Competitor } from "@/lib/mock-data/types";
import { safeIsoString } from "@/lib/utils";

// Runtime cache for live queries
let memoryCompetitors: Competitor[] = [];

export async function getCompetitors(orgId?: string): Promise<Competitor[]> {
  if (db) {
    try {
      const records = await db.query.competitors.findMany({
        where: orgId ? eq(schema.competitors.orgId, orgId) : undefined,
        orderBy: [desc(schema.competitors.lastChangeAt)],
      });
      if (records && records.length > 0) {
        return records.map((r) => ({
          id: r.id,
          name: r.name,
          domain: r.domain,
          logoUrl: r.logoUrl || undefined,
          industry: r.industry,
          monitoringFrequency:
            (r.monitoringFrequency as "hourly" | "daily" | "weekly") || "daily",
          status: (r.status as "active" | "paused" | "error") || "active",
          riskScore: r.riskScore ?? 0,
          changesCount: r.changesCount ?? 0,
          highImpactChangesCount: r.highImpactChangesCount ?? 0,
          lastChangeAt: safeIsoString(r.lastChangeAt),
          currentHeadline: r.currentHeadline || "",
          currentPositioning: r.currentPositioning || "",
          currentPricingSummary: r.currentPricingSummary || "",
          featureCategories: (r.featureCategories as string[]) || [],
        }));
      }
    } catch (err) {
      console.warn("DB query failed, falling back to memory:", err);
    }
  }
  return memoryCompetitors;
}

export async function getCompetitorById(
  id: string,
  orgId?: string,
): Promise<Competitor | null> {
  if (db) {
    try {
      const condition = orgId
        ? and(
            eq(schema.competitors.id, id),
            eq(schema.competitors.orgId, orgId),
          )
        : eq(schema.competitors.id, id);

      const r = await db.query.competitors.findFirst({
        where: condition,
      });
      if (r) {
        return {
          id: r.id,
          name: r.name,
          domain: r.domain,
          logoUrl: r.logoUrl || undefined,
          industry: r.industry,
          monitoringFrequency:
            (r.monitoringFrequency as "hourly" | "daily" | "weekly") || "daily",
          status: (r.status as "active" | "paused" | "error") || "active",
          riskScore: r.riskScore ?? 0,
          changesCount: r.changesCount ?? 0,
          highImpactChangesCount: r.highImpactChangesCount ?? 0,
          lastChangeAt: safeIsoString(r.lastChangeAt),
          currentHeadline: r.currentHeadline || "",
          currentPositioning: r.currentPositioning || "",
          currentPricingSummary: r.currentPricingSummary || "",
          featureCategories: (r.featureCategories as string[]) || [],
        };
      }
    } catch (err) {
      console.warn("DB query failed, falling back to memory:", err);
    }
  }
  return memoryCompetitors.find((c) => c.id === id) || null;
}

export async function createCompetitor(
  input: {
    name: string;
    domain: string;
    industry: string;
    monitoringFrequency?: "hourly" | "daily" | "weekly";
  },
  orgId: string = "default-org",
): Promise<Competitor> {
  const newComp: Competitor = {
    id: `comp-${Date.now()}`,
    name: input.name,
    domain: input.domain.replace(/^https?:\/\//, "").replace(/\/$/, ""),
    industry: input.industry,
    monitoringFrequency: input.monitoringFrequency || "daily",
    status: "active",
    riskScore: 50,
    changesCount: 0,
    highImpactChangesCount: 0,
    lastChangeAt: new Date().toISOString(),
    currentHeadline: "Monitoring initialized",
    currentPositioning: "Analyzing initial page scans",
    currentPricingSummary: "Analyzing initial pricing tables",
    featureCategories: [],
  };

  if (db) {
    try {
      // 1. Insert Competitor Record
      await db.insert(schema.competitors).values({
        id: newComp.id,
        orgId,
        name: newComp.name,
        domain: newComp.domain,
        industry: newComp.industry,
        monitoringFrequency: newComp.monitoringFrequency,
        status: newComp.status,
        riskScore: newComp.riskScore,
        changesCount: newComp.changesCount,
        highImpactChangesCount: newComp.highImpactChangesCount,
        lastChangeAt: new Date(),
        currentHeadline: newComp.currentHeadline,
        currentPositioning: newComp.currentPositioning,
        currentPricingSummary: newComp.currentPricingSummary,
        featureCategories: newComp.featureCategories,
      });

      // 2. Insert Default Homepage Competitor Page
      const rootPageId = `page-${newComp.id}-root`;
      await db
        .insert(schema.competitorPages)
        .values({
          id: rootPageId,
          competitorId: newComp.id,
          pageType: "homepage",
          url: `https://${newComp.domain}`,
          path: "/",
          status: "active",
          discoveredVia: "manual",
          lastCrawledAt: null,
        })
        .onConflictDoNothing();

      // 3. Insert Monitoring Job so automated background cron picks it up immediately
      await db
        .insert(schema.monitoringJobs)
        .values({
          id: `job-${newComp.id}`,
          competitorId: newComp.id,
          pagesMonitored: 1,
          lastScanAt: new Date(),
          nextScanAt: new Date(), // Due immediately for initial baseline
          status: "active",
        })
        .onConflictDoNothing();
    } catch (err) {
      console.warn("DB competitor creation notice:", err);
    }
  }

  memoryCompetitors.unshift(newComp);
  return newComp;
}

export async function deleteCompetitor(
  id: string,
  orgId?: string,
): Promise<boolean> {
  if (db) {
    try {
      const condition = orgId
        ? and(
            eq(schema.competitors.id, id),
            eq(schema.competitors.orgId, orgId),
          )
        : eq(schema.competitors.id, id);

      await db.delete(schema.competitors).where(condition);
    } catch (err) {
      console.warn("DB delete failed:", err);
    }
  }
  memoryCompetitors = memoryCompetitors.filter((c) => c.id !== id);
  return true;
}

export async function toggleCompetitorMonitoring(
  id: string,
  orgId?: string,
): Promise<Competitor | null> {
  const comp = await getCompetitorById(id, orgId);
  if (!comp) return null;

  const nextStatus = comp.status === "active" ? "paused" : "active";
  comp.status = nextStatus;

  if (db) {
    try {
      const condition = orgId
        ? and(
            eq(schema.competitors.id, id),
            eq(schema.competitors.orgId, orgId),
          )
        : eq(schema.competitors.id, id);

      await db
        .update(schema.competitors)
        .set({ status: nextStatus, updatedAt: new Date() })
        .where(condition);
    } catch (err) {
      console.warn("DB update failed:", err);
    }
  }

  memoryCompetitors = memoryCompetitors.map((c) =>
    c.id === id ? { ...c, status: nextStatus } : c,
  );
  return comp;
}

export function clearCompetitorsMemory(): void {
  memoryCompetitors = [];
}
