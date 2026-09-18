import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const expectedSecret = process.env.INTERNAL_API_SECRET;

  if (expectedSecret && authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();

    // Query active pages where domain is not paused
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
          },
        },
        snapshots: {
          take: 1,
          orderBy: { createdAt: "desc" },
          select: {
            sha256Hash: true,
            extractedText: true,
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
