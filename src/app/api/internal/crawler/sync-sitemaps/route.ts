import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncDomainSitemap } from "@/lib/services/sitemap";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const expectedSecret = process.env.INTERNAL_API_SECRET;

  if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const activeDomains = await prisma.domain.findMany({
      where: {
        crawlStatus: { not: "paused" },
      },
      select: { id: true, canonicalDomain: true },
      take: 20,
    });

    const results = [];
    for (const domain of activeDomains) {
      const res = await syncDomainSitemap(domain.id);
      results.push({
        domain: domain.canonicalDomain,
        ...res,
      });
    }

    return NextResponse.json({
      success: true,
      syncedCount: results.length,
      results,
    });
  } catch (error: any) {
    console.error("[API crawler/sync-sitemaps] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to sync sitemaps" },
      { status: 500 },
    );
  }
}
