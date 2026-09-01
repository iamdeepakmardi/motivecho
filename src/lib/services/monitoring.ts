import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { MonitoringJob } from "@/lib/mock-data/types";
import { runCompetitorCrawl, CrawlExecutionResult } from "./crawler/engine";

let memoryMonitoringJobs: MonitoringJob[] = [];

export async function getMonitoringJobs(): Promise<MonitoringJob[]> {
  if (db) {
    try {
      const records = await db.query.monitoringJobs.findMany();
      if (records.length > 0) {
        return records.map(r => ({
          id: r.id,
          competitorId: r.competitorId,
          pagesMonitored: r.pagesMonitored,
          lastScanAt: r.lastScanAt.toISOString(),
          nextScanAt: r.nextScanAt.toISOString(),
          status: r.status as "active" | "paused" | "error",
        }));
      }
    } catch (err) {
      console.warn("DB query failed, using memory:", err);
    }
  }
  return memoryMonitoringJobs;
}

export async function triggerImmediateScan(
  competitorId: string, 
  extra?: { competitorName?: string; domain?: string; url?: string }
): Promise<CrawlExecutionResult> {
  const result = await runCompetitorCrawl({ 
    competitorId,
    competitorName: extra?.competitorName,
    domain: extra?.domain,
    url: extra?.url,
  });

  // Update job timestamps in memory & db
  const now = new Date();
  const nextScan = new Date(Date.now() + 24 * 60 * 60 * 1000);

  memoryMonitoringJobs = memoryMonitoringJobs.map(job => {
    if (job.competitorId === competitorId) {
      return {
        ...job,
        lastScanAt: now.toISOString(),
        nextScanAt: nextScan.toISOString(),
      };
    }
    return job;
  });

  if (db) {
    try {
      await db.update(schema.monitoringJobs)
        .set({ lastScanAt: now, nextScanAt: nextScan })
        .where(eq(schema.monitoringJobs.competitorId, competitorId));
    } catch (err) {
      console.warn("DB update failed:", err);
    }
  }

  return result;
}

export async function toggleJobStatus(competitorId: string): Promise<MonitoringJob | null> {
  const job = memoryMonitoringJobs.find(j => j.competitorId === competitorId);
  if (!job) return null;

  const nextStatus = job.status === "active" ? "paused" : "active";
  job.status = nextStatus;

  if (db) {
    try {
      await db.update(schema.monitoringJobs)
        .set({ status: nextStatus })
        .where(eq(schema.monitoringJobs.competitorId, competitorId));
    } catch (err) {
      console.warn("DB update failed:", err);
    }
  }

  return job;
}
