import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { lte, eq, and } from "drizzle-orm";
import { triggerImmediateScan } from "@/lib/services/monitoring";

import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

const CRON_SECRET = process.env.CRON_SECRET || "";
const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET || "";

function isAuthorized(request: Request): boolean {
  if (
    process.env.NODE_ENV === "production" &&
    !CRON_SECRET &&
    !INTERNAL_API_SECRET
  ) {
    console.error(
      "[CRON] Neither CRON_SECRET nor INTERNAL_API_SECRET configured in production. Rejecting request.",
    );
    return false;
  }
  if (!CRON_SECRET && !INTERNAL_API_SECRET) {
    return process.env.NODE_ENV !== "production"; // allow in local dev if unset
  }

  const authHeader = request.headers.get("Authorization");
  const xSecret = request.headers.get("x-cron-secret");
  const xInternal = request.headers.get("x-internal-secret");
  const { searchParams } = new URL(request.url);
  // Disallow query parameter secrets in production to prevent URL logging in proxies/analytics
  const allowQuerySecret = process.env.NODE_ENV !== "production";
  const querySecret = allowQuerySecret ? searchParams.get("secret") : null;

  const matchesCron =
    Boolean(CRON_SECRET) &&
    (authHeader === `Bearer ${CRON_SECRET}` ||
      xSecret === CRON_SECRET ||
      (querySecret !== null && querySecret === CRON_SECRET));

  const matchesInternal =
    Boolean(INTERNAL_API_SECRET) &&
    (authHeader === `Bearer ${INTERNAL_API_SECRET}` ||
      xInternal === INTERNAL_API_SECRET ||
      (querySecret !== null && querySecret === INTERNAL_API_SECRET));

  return matchesCron || matchesInternal;
}

export async function GET(request: Request) {
  return POST(request);
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized cron execution" },
      { status: 401 },
    );
  }

  const startTime = Date.now();

  try {
    if (!db) {
      return NextResponse.json({
        success: true,
        message: "No database connected. Memory-only mode.",
        scanned: 0,
      });
    }

    const now = new Date();

    // Query active monitoring jobs due for scan (clamped to 2 for Cloudflare 50-subrequest limit)
    const dueJobs = await db.query.monitoringJobs.findMany({
      where: and(
        eq(schema.monitoringJobs.status, "active"),
        lte(schema.monitoringJobs.nextScanAt, now),
      ),
      limit: 2,
    });

    if (dueJobs.length === 0) {
      return NextResponse.json({
        success: true,
        message: "All monitored competitors are up to date.",
        scanned: 0,
        durationMs: Date.now() - startTime,
      });
    }

    const MAX_EXECUTION_TIME_MS = 20000; // Keep safely within 20s for serverless execution
    const CHUNK_SIZE = 2;

    const results: Array<{
      competitorId: string;
      competitorName: string;
      status: string;
      changesDetected: number;
    }> = [];

    // Filter valid active competitors
    const compIds = dueJobs.map((j) => j.competitorId);
    const targetCompetitors: Array<{
      id: string;
      name: string;
      domain: string;
      monitoringFrequency: string;
    }> = [];

    for (const job of dueJobs) {
      const comp = await db.query.competitors.findFirst({
        where: eq(schema.competitors.id, job.competitorId),
      });
      if (comp && comp.status === "active") {
        targetCompetitors.push({
          id: comp.id,
          name: comp.name,
          domain: comp.domain,
          monitoringFrequency: comp.monitoringFrequency,
        });
      } else {
        // Self-heal: inactive or deleted competitor found in dueJobs. Update job status & push nextScanAt
        await db
          .update(schema.monitoringJobs)
          .set({
            status: comp ? comp.status : "paused",
            nextScanAt: new Date(Date.now() + 24 * 3600 * 1000),
          })
          .where(eq(schema.monitoringJobs.competitorId, job.competitorId))
          .catch(() => {});
      }
    }

    // Process in bounded concurrent chunks
    for (let i = 0; i < targetCompetitors.length; i += CHUNK_SIZE) {
      if (Date.now() - startTime > MAX_EXECUTION_TIME_MS) {
        console.warn(
          `[CRON] Execution budget reached (${Date.now() - startTime}ms). Remaining ${targetCompetitors.length - i} jobs deferred to next cycle.`,
        );
        break;
      }

      const chunk = targetCompetitors.slice(i, i + CHUNK_SIZE);
      const chunkResults = await Promise.allSettled(
        chunk.map(async (competitor) => {
          const scanResult = await triggerImmediateScan(competitor.id, {
            competitorName: competitor.name,
            domain: competitor.domain,
            monitoringFrequency: competitor.monitoringFrequency,
          });
          return {
            competitorId: competitor.id,
            competitorName: competitor.name,
            status: "completed",
            changesDetected: scanResult.hasChange ? 1 : 0,
          };
        }),
      );

      for (let j = 0; j < chunkResults.length; j++) {
        const item = chunkResults[j];
        const comp = chunk[j];
        if (item.status === "fulfilled") {
          results.push(item.value);
        } else {
          console.error(`Cron scan failed for ${comp.name}:`, item.reason);
          results.push({
            competitorId: comp.id,
            competitorName: comp.name,
            status: "error",
            changesDetected: 0,
          });
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `Completed automated cron scan of ${results.length}/${targetCompetitors.length} due competitor(s).`,
      scanned: results.length,
      totalDue: targetCompetitors.length,
      deferred: Math.max(0, targetCompetitors.length - results.length),
      results,
      durationMs: Date.now() - startTime,
    });
  } catch (error: unknown) {
    return internalErrorResponse(error, "Cron execution error");
  }
}
