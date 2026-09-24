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

    return NextResponse.json({ jobs, count: jobs.length });
  } catch (error: any) {
    console.error("[API crawler/jobs] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch jobs" },
      { status: 500 },
    );
  }
}
