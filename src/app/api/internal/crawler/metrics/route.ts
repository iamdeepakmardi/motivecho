import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const expectedSecret = process.env.INTERNAL_API_SECRET;

  if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Fetch 24-hour crawl metrics
    const metrics = await prisma.crawlMetric.findMany({
      where: {
        timestamp: { gte: twentyFourHoursAgo },
      },
      orderBy: { timestamp: "desc" },
    });

    const totalCrawls = metrics.length;
    let totalChanges = 0;
    let totalScreenshots = 0;
    let totalErrors = 0;
    let totalDurationMs = 0;
    let durationCount = 0;

    const statusCounts: Record<string, number> = {};
    const uniqueDomains = new Set<string>();

    for (const m of metrics) {
      if (m.hasChange) totalChanges++;
      if (m.screenshotCaptured) totalScreenshots++;
      if (m.httpStatus >= 400 || m.error) totalErrors++;
      if (m.durationMs && m.durationMs > 0) {
        totalDurationMs += m.durationMs;
        durationCount++;
      }
      uniqueDomains.add(m.domainId);

      const statusKey = String(m.httpStatus || "unknown");
      statusCounts[statusKey] = (statusCounts[statusKey] || 0) + 1;
    }

    // Fetch 24-hour cron audit runs
    const cronAudits = await prisma.cronRunAudit.findMany({
      where: {
        triggeredAt: { gte: twentyFourHoursAgo },
      },
      orderBy: { triggeredAt: "desc" },
    });

    const cronStats = {
      totalRuns: cronAudits.length,
      successfulRuns: cronAudits.filter((a) => a.status === "success").length,
      failedRuns: cronAudits.filter((a) => a.status !== "success").length,
      totalJobsDispatched: cronAudits.reduce((acc, a) => acc + (a.jobCount || 0), 0),
      totalStuckDomainsReset: cronAudits.reduce((acc, a) => acc + (a.stuckDomainsReset || 0), 0),
      latestAudit: cronAudits[0] || null,
    };

    return NextResponse.json({
      period: "last_24_hours",
      windowStart: twentyFourHoursAgo.toISOString(),
      windowEnd: now.toISOString(),
      summary: {
        totalCrawls,
        uniqueDomainsCrawled: uniqueDomains.size,
        totalChangesDetected: totalChanges,
        totalScreenshotsCaptured: totalScreenshots,
        totalErrors,
        averageDurationMs: durationCount > 0 ? Math.round(totalDurationMs / durationCount) : null,
        statusDistribution: statusCounts,
      },
      cronStats,
      recentMetrics: metrics.slice(0, 15),
    });
  } catch (error: any) {
    console.error("[API crawler/metrics] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch metrics" },
      { status: 500 },
    );
  }
}
