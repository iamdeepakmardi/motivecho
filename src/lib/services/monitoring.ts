import { db, schema } from "@/lib/db";
import { eq, inArray } from "drizzle-orm";
import { MonitoringJob } from "@/lib/mock-data/types";
import { runCompetitorCrawl, CrawlExecutionResult } from "./crawler/engine";
import { safeIsoString } from "@/lib/utils";
import { allowMemoryFallback } from "@/lib/production";

import { addGlobalDomain, saveGlobalDomainPages } from "./vault";
import { normalizeDomain, inferPageType } from "@/lib/utils/url-validator";

let memoryMonitoringJobs: MonitoringJob[] = [];

/** Converts a monitoring frequency string to milliseconds */
function frequencyToMs(frequency: string): number {
  switch (frequency) {
    case "hourly":
      return 60 * 60 * 1000;
    case "weekly":
      return 7 * 24 * 60 * 60 * 1000;
    case "daily":
    default:
      return 24 * 60 * 60 * 1000;
  }
}

export async function getMonitoringJobs(
  orgId?: string,
): Promise<MonitoringJob[]> {
  if (db) {
    try {
      let competitorIds: string[] | undefined;
      if (orgId) {
        const orgCompetitors = await db.query.competitors.findMany({
          where: eq(schema.competitors.orgId, orgId),
          columns: { id: true },
        });
        competitorIds = orgCompetitors.map((c) => c.id);
        if (competitorIds.length === 0) return [];
      }

      const records = await db.query.monitoringJobs.findMany({
        where: competitorIds
          ? inArray(schema.monitoringJobs.competitorId, competitorIds)
          : undefined,
      });

      return records.map((r) => ({
        id: r.id,
        competitorId: r.competitorId,
        pagesMonitored: r.pagesMonitored ?? 1,
        lastScanAt: safeIsoString(r.lastScanAt),
        nextScanAt: safeIsoString(r.nextScanAt),
        status: (r.status as "active" | "paused" | "error") || "active",
      }));
    } catch (err) {
      console.warn("DB query failed:", err);
      if (!allowMemoryFallback()) throw err;
    }
  }

  if (!allowMemoryFallback()) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  return memoryMonitoringJobs;
}

export interface CrawlerTelemetry {
  status: "healthy" | "degraded" | "offline";
  service: string;
  cronSchedule: string;
  queuesActive: boolean;
  activeRunners: number;
  totalMonitored: number;
  lastCrawlAt: string | null;
  workerHealthTimestamp: string | null;
}

export async function getCrawlerTelemetry(
  orgId?: string,
): Promise<CrawlerTelemetry> {
  const jobs = await getMonitoringJobs(orgId);
  const activeRunners = jobs.filter((j) => j.status === "active").length;
  const totalMonitored = jobs.length;

  let lastCrawlAt: string | null = null;
  for (const j of jobs) {
    if (j.lastScanAt) {
      if (!lastCrawlAt || new Date(j.lastScanAt) > new Date(lastCrawlAt)) {
        lastCrawlAt = j.lastScanAt;
      }
    }
  }

  let status: "healthy" | "degraded" | "offline" = "healthy";
  let workerHealthTimestamp: string | null = null;
  const crawlerUrl =
    process.env.INTERNAL_CRAWLER_URL ||
    "https://motivecho-crawler.deepakmardi22.workers.dev";

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${crawlerUrl}/health`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      workerHealthTimestamp = data.timestamp || new Date().toISOString();
      status = "healthy";
    } else {
      status = "degraded";
    }
  } catch {
    status = activeRunners > 0 ? "degraded" : "healthy";
  }

  return {
    status,
    service: "motivecho-crawler",
    cronSchedule: "Hourly (0 * * * *)",
    queuesActive: true,
    activeRunners,
    totalMonitored,
    lastCrawlAt,
    workerHealthTimestamp,
  };
}

export async function triggerImmediateScan(
  competitorId: string,
  extra?: {
    competitorName?: string;
    domain?: string;
    url?: string;
    monitoringFrequency?: string;
  },
): Promise<CrawlExecutionResult> {
  // 1. Ensure domain is enrolled into the Data Moat (globalDomains & globalDomainPages)
  let resolvedDomain = extra?.domain;
  let targetUrl = extra?.url;

  if (!resolvedDomain && targetUrl) {
    try {
      resolvedDomain = new URL(targetUrl.startsWith("http") ? targetUrl : `https://${targetUrl}`).hostname;
    } catch {}
  }

  if (!resolvedDomain && db) {
    try {
      const comp = await db.query.competitors.findFirst({
        where: eq(schema.competitors.id, competitorId),
      });
      if (comp) {
        resolvedDomain = comp.domain;
        if (!targetUrl) targetUrl = `https://${comp.domain}`;
      }
    } catch {}
  }

  if (resolvedDomain) {
    const cleanDomain = normalizeDomain(resolvedDomain);
    const domainName = extra?.competitorName || cleanDomain;
    const path = targetUrl ? new URL(targetUrl.startsWith("http") ? targetUrl : `https://${targetUrl}`).pathname : "/";
    const pageType = inferPageType(path);

    try {
      await addGlobalDomain({
        domain: cleanDomain,
        name: domainName,
        industry: "Technology",
        isAdminTracked: true,
        status: "active",
        monitoringFrequency: (extra?.monitoringFrequency as "hourly" | "daily" | "weekly") || "daily",
      });

      await saveGlobalDomainPages(cleanDomain, [
        {
          url: targetUrl || `https://${cleanDomain}`,
          path: path || "/",
          pageType: pageType || "homepage",
          discoveredVia: "manual",
        },
      ]);
    } catch (moatErr) {
      console.warn("[TriggerImmediateScan] Global Moat enrollment notice:", moatErr);
    }
  }

  const result = await runCompetitorCrawl({
    competitorId,
    competitorName: extra?.competitorName,
    domain: extra?.domain || resolvedDomain,
    url: extra?.url || targetUrl,
  });

  const now = new Date();
  const frequencyMs = frequencyToMs(extra?.monitoringFrequency || "daily");
  const nextScan = new Date(now.getTime() + frequencyMs);

  if (allowMemoryFallback()) {
    memoryMonitoringJobs = memoryMonitoringJobs.map((job) => {
      if (job.competitorId === competitorId) {
        return {
          ...job,
          lastScanAt: now.toISOString(),
          nextScanAt: nextScan.toISOString(),
        };
      }
      return job;
    });
  }

  if (db) {
    try {
      await db
        .update(schema.monitoringJobs)
        .set({ lastScanAt: now, nextScanAt: nextScan })
        .where(eq(schema.monitoringJobs.competitorId, competitorId));
    } catch (err) {
      console.warn("DB update failed:", err);
      if (!allowMemoryFallback()) throw err;
    }
  }

  return result;
}

export async function toggleJobStatus(
  competitorId: string,
  orgId?: string,
): Promise<MonitoringJob | null> {
  if (db) {
    try {
      if (orgId) {
        const competitor = await db.query.competitors.findFirst({
          where: eq(schema.competitors.id, competitorId),
          columns: { orgId: true },
        });
        if (!competitor || competitor.orgId !== orgId) return null;
      }

      const job = await db.query.monitoringJobs.findFirst({
        where: eq(schema.monitoringJobs.competitorId, competitorId),
      });
      if (!job) return null;

      const nextStatus = job.status === "active" ? "paused" : "active";
      await db
        .update(schema.monitoringJobs)
        .set({ status: nextStatus })
        .where(eq(schema.monitoringJobs.competitorId, competitorId));

      return {
        id: job.id,
        competitorId: job.competitorId,
        pagesMonitored: job.pagesMonitored ?? 1,
        lastScanAt: safeIsoString(job.lastScanAt),
        nextScanAt: safeIsoString(job.nextScanAt),
        status: nextStatus as "active" | "paused" | "error",
      };
    } catch (err) {
      console.warn("DB update failed:", err);
      if (!allowMemoryFallback()) throw err;
    }
  }

  if (!allowMemoryFallback()) return null;

  const job = memoryMonitoringJobs.find((j) => j.competitorId === competitorId);
  if (!job) return null;

  const nextStatus = job.status === "active" ? "paused" : "active";
  job.status = nextStatus;
  return job;
}
