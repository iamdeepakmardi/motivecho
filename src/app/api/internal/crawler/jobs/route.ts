import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActivePagesForCrawling } from "@/lib/services/pages";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const expectedSecret = process.env.INTERNAL_API_SECRET;

  if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startTime = Date.now();
  try {
    const now = new Date();

    // Watchdog (Item 7): Fix permanent "crawling" trap with 15-minute threshold
    const fifteenMinutesAgo = new Date(now.getTime() - 15 * 60 * 1000);

    // 1. Domains stuck in "crawling" > 15m that ALREADY have at least one snapshot -> recover to "active"
    const recoveredDomains = await prisma.domain.findMany({
      where: {
        crawlStatus: "crawling",
        firstSeenAt: { lte: fifteenMinutesAgo },
        pages: { some: { snapshots: { some: {} } } },
      },
      select: { id: true },
    });
    if (recoveredDomains.length > 0) {
      await prisma.domain.updateMany({
        where: { id: { in: recoveredDomains.map((d) => d.id) } },
        data: {
          crawlStatus: "active",
          lastError: null,
        },
      });
      console.log(
        `[Watchdog] Recovered ${recoveredDomains.length} domain(s) stuck in "crawling" with existing snapshots to "active".`,
      );
    }

    // 2. Domains stuck in "crawling" > 45m with NO snapshots at all -> mark "failed"
    // Generous 45m window allows multi-domain batch onboarding queues (e.g. 20 surfaces * 25s = 500s)
    // to process smoothly without premature timeout.
    const fortyFiveMinutesAgo = new Date(now.getTime() - 45 * 60 * 1000);
    const stuckDomains = await prisma.domain.findMany({
      where: {
        crawlStatus: "crawling",
        firstSeenAt: { lte: fortyFiveMinutesAgo },
        pages: { none: { snapshots: { some: {} } } },
      },
      select: { id: true },
    });
    if (stuckDomains.length > 0) {
      await prisma.domain.updateMany({
        where: { id: { in: stuckDomains.map((d) => d.id) } },
        data: {
          crawlStatus: "failed",
          lastError:
            "Initial crawl timed out. Please retry by removing and re-adding this competitor.",
        },
      });
      console.log(
        `[Watchdog] Reset ${stuckDomains.length} domain(s) stuck in "crawling" to "failed".`,
      );
    }

    // Query active pages using priority-driven crawl budget selection.
    //
    // Free Tier Budget: CF Browser Run = 600 seconds/day. Each browser screenshot ≈ 5s.
    // Max daily screenshots ≈ 120. With hourly crons that's ≈5 screenshots per cron run.
    // maxPerDomain=3: limits a single competitor from consuming all browser budget in one cron run.
    // batchLimit=20: limits total queue messages dispatched per cron to prevent queue backlog explosion.
    const jobs = await getActivePagesForCrawling({
      maxPerDomain: 3,
      batchLimit: 20,
    });

    const executionMs = Date.now() - startTime;

    // Cron Run Audit Trail (Item 23): Persist audit record in Postgres
    if (prisma.cronRunAudit?.create) {
      await prisma.cronRunAudit
        .create({
          data: {
            jobCount: jobs.length,
            stuckDomainsReset: stuckDomains.length + recoveredDomains.length,
            executionMs,
            status: "success",
          },
        })
        .catch((err) =>
          console.warn(
            "[CronRunAudit Warning] Failed to persist audit row:",
            err,
          ),
        );
    }

    console.log(
      JSON.stringify({
        event: "cron_jobs_fetched",
        count: jobs.length,
        stuckDomainsReset: stuckDomains.length,
        recoveredDomains: recoveredDomains.length,
        executionMs,
        timestamp: new Date().toISOString(),
      }),
    );

    return NextResponse.json({ jobs, count: jobs.length });
  } catch (error: any) {
    console.error("[API crawler/jobs] Error:", error);
    if (prisma.cronRunAudit?.create) {
      await prisma.cronRunAudit
        .create({
          data: {
            jobCount: 0,
            stuckDomainsReset: 0,
            executionMs: Date.now() - startTime,
            status: "error",
            error: error.message || "Failed to fetch jobs",
          },
        })
        .catch(() => {});
    }
    return NextResponse.json(
      { error: error.message || "Failed to fetch jobs" },
      { status: 500 },
    );
  }
}
