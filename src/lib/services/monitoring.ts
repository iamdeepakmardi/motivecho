import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { MonitoringJob } from "@/lib/mock-data/types";
import { runCompetitorCrawl, CrawlExecutionResult } from "./crawler/engine";
import { safeIsoString } from "@/lib/utils";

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

export async function getMonitoringJobs(): Promise<MonitoringJob[]> {
  if (db) {
    try {
      const records = await db.query.monitoringJobs.findMany();
      if (records && records.length > 0) {
        return records.map((r) => ({
          id: r.id,
          competitorId: r.competitorId,
          pagesMonitored: r.pagesMonitored ?? 1,
          lastScanAt: safeIsoString(r.lastScanAt),
          nextScanAt: safeIsoString(r.nextScanAt),
          status: (r.status as "active" | "paused" | "error") || "active",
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
  extra?: {
    competitorName?: string;
    domain?: string;
    url?: string;
    monitoringFrequency?: string;
  },
): Promise<CrawlExecutionResult> {
  const result = await runCompetitorCrawl({
    competitorId,
    competitorName: extra?.competitorName,
    domain: extra?.domain,
    url: extra?.url,
  });

  const now = new Date();
  // Use the competitor's actual monitoring frequency for correct next scan scheduling
  const frequencyMs = frequencyToMs(extra?.monitoringFrequency || "daily");
  const nextScan = new Date(now.getTime() + frequencyMs);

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

  if (db) {
    try {
      await db
        .update(schema.monitoringJobs)
        .set({ lastScanAt: now, nextScanAt: nextScan })
        .where(eq(schema.monitoringJobs.competitorId, competitorId));
    } catch (err) {
      console.warn("DB update failed:", err);
    }
  }

  return result;
}

export async function toggleJobStatus(
  competitorId: string,
): Promise<MonitoringJob | null> {
  const job = memoryMonitoringJobs.find((j) => j.competitorId === competitorId);
  if (!job) return null;

  const nextStatus = job.status === "active" ? "paused" : "active";
  job.status = nextStatus;

  if (db) {
    try {
      await db
        .update(schema.monitoringJobs)
        .set({ status: nextStatus })
        .where(eq(schema.monitoringJobs.competitorId, competitorId));
    } catch (err) {
      console.warn("DB update failed:", err);
    }
  }

  return job;
}
