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

  try {
    const now = new Date();

    // Watchdog: reset domains stuck in "crawling" > 90 minutes with no snapshots
    const ninetyMinutesAgo = new Date(now.getTime() - 90 * 60 * 1000);
    const stuckDomains = await prisma.domain.findMany({
      where: {
        crawlStatus: "crawling",
        firstSeenAt: { lte: ninetyMinutesAgo },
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

    // Query active pages using priority-driven crawl budget selection
    const jobs = await getActivePagesForCrawling({
      maxPerDomain: 10,
      batchLimit: 50,
    });

    console.log(
      JSON.stringify({
        event: "cron_jobs_fetched",
        count: jobs.length,
        stuckDomainsReset: stuckDomains.length,
        timestamp: new Date().toISOString(),
      }),
    );

    return NextResponse.json({ jobs, count: jobs.length });
  } catch (error: any) {
    console.error("[API crawler/jobs] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch jobs" },
      { status: 500 },
    );
  }
}
