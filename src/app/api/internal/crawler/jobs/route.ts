import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncDomainSitemap } from "@/lib/services/sitemap";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const expectedSecret = process.env.INTERNAL_API_SECRET;

  if (expectedSecret && authHeader !== `Bearer ${expectedSecret}`) {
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

    // 2. Query active pages where domain is not paused
    const pages = await prisma.page.findMany({
      where: {
        domain: {
          crawlStatus: { not: "paused" },
        },
      },
      include: {
        domain: {
          select: {
            id: true,
            canonicalDomain: true,
            name: true,
            trackedBy: {
              where: { removedAt: null, relevancePrompt: { not: null } },
              select: { relevancePrompt: true },
              take: 1,
            },
          },
        },
        snapshots: {
          take: 1,
          orderBy: { createdAt: "desc" },
          select: {
            sha256Hash: true,
            extractedText: true,
            screenshotUrl: true,
          },
        },
      },
      take: 50, // Batch limit per cron run
    });

    // Filter pages that are due based on their crawlFrequency (in minutes)
    const duePages = pages.filter((page) => {
      if (!page.lastCrawledAt) return true;
      const elapsedMinutes =
        (now.getTime() - new Date(page.lastCrawledAt).getTime()) / 60000;
      return elapsedMinutes >= page.crawlFrequency;
    });

    const jobs = duePages.map((page) => ({
      jobId: `job-${page.id}-${Date.now()}`,
      domainId: page.domain.id,
      canonicalDomain: page.domain.canonicalDomain,
      domainName: page.domain.name,
      pageId: page.id,
      url: page.url,
      pageType: page.pageType,
      previousHash: page.snapshots[0]?.sha256Hash,
      previousText: page.snapshots[0]?.extractedText,
      previousScreenshotUrl: page.snapshots[0]?.screenshotUrl,
      relevancePrompt: page.domain.trackedBy[0]?.relevancePrompt || undefined,
    }));

    return NextResponse.json({ jobs, count: jobs.length });
  } catch (error: any) {
    console.error("[API crawler/jobs] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch jobs" },
      { status: 500 },
    );
  }
}
