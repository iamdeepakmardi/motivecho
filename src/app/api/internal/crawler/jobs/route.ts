import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncDomainSitemap } from "@/lib/services/sitemap";
import { getActivePagesForCrawling } from "@/lib/services/pages";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const expectedSecret = process.env.INTERNAL_API_SECRET;

  if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // 1. Check for domains due for daily sitemap synchronization
    const domainsDueForSitemap = await prisma.domain.findMany({
      where: {
        crawlStatus: { not: "paused" },
        OR: [
          { lastSitemapSyncAt: null },
          { lastSitemapSyncAt: { lte: oneDayAgo } },
        ],
      },
      select: { id: true },
      take: 5,
    });

    for (const domain of domainsDueForSitemap) {
      await syncDomainSitemap(domain.id).catch((err) =>
        console.warn(`[Sitemap Sync Warning domain:${domain.id}]:`, err),
      );
    }

    // 2. Query active pages using priority-driven crawl budget selection
    const jobs = await getActivePagesForCrawling({
      maxPerDomain: 10,
      batchLimit: 50,
    });

    // Debug mode: expose raw DB state to diagnose filtering issues
    // Usage: GET /api/internal/crawler/jobs?debug=1
    const requestUrl = new URL(request.url);
    if (requestUrl.searchParams.get("debug") === "1") {
      const rawPages = await prisma.page.findMany({
        where: { domain: { crawlStatus: { not: "paused" } } },
        select: {
          id: true,
          url: true,
          pageType: true,
          isDiscovered: true,
          crawlFrequency: true,
          lastCrawledAt: true,
          lastCrawlStatus: true,
          domain: { select: { canonicalDomain: true, crawlStatus: true } },
        },
        take: 100,
      });
      const now2 = new Date();
      const debugInfo = rawPages.map((p) => {
        const elapsedMinutes = p.lastCrawledAt
          ? (now2.getTime() - new Date(p.lastCrawledAt).getTime()) / 60000
          : null;
        const effectiveFrequency =
          p.lastCrawlStatus === "auth_required" ||
          p.lastCrawlStatus === "not_found"
            ? Math.max(p.crawlFrequency, 10080)
            : p.crawlFrequency;
        return {
          url: p.url,
          domain: p.domain.canonicalDomain,
          domainCrawlStatus: p.domain.crawlStatus,
          pageType: p.pageType,
          isDiscovered: p.isDiscovered,
          crawlFrequency: p.crawlFrequency,
          effectiveFrequency,
          lastCrawledAt: p.lastCrawledAt,
          lastCrawlStatus: p.lastCrawlStatus,
          elapsedMinutes: elapsedMinutes?.toFixed(1),
          isDue:
            p.lastCrawledAt === null ||
            (elapsedMinutes !== null &&
              elapsedMinutes >= effectiveFrequency),
          filterReason: p.isDiscovered
            ? "SKIPPED: isDiscovered=true (catalog page)"
            : p.lastCrawledAt !== null &&
                elapsedMinutes !== null &&
                elapsedMinutes < effectiveFrequency
              ? `SKIPPED: only ${elapsedMinutes?.toFixed(1)}min elapsed, need ${effectiveFrequency}min`
              : "ELIGIBLE",
        };
      });
      return NextResponse.json({ jobs, count: jobs.length, debug: debugInfo });
    }

    return NextResponse.json({ jobs, count: jobs.length });
  } catch (error: any) {
    console.error("[API crawler/jobs] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch jobs" },
      { status: 500 },
    );
  }
}
