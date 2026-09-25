import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncDomainSitemap } from "@/lib/services/sitemap";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(request: Request): boolean {
  const authHeader = request.headers.get("Authorization");
  const cronSecret = process.env.CRON_SECRET;
  const internalSecret = process.env.INTERNAL_API_SECRET;

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }
  if (internalSecret && authHeader === `Bearer ${internalSecret}`) {
    return true;
  }
  return false;
}

async function handleSyncSitemaps(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Select active domains least-recently synced (nulls first, then oldest timestamp)
    const activeDomains = await prisma.domain.findMany({
      where: {
        crawlStatus: { not: "paused" },
      },
      select: { id: true, canonicalDomain: true, lastSitemapSyncAt: true },
      orderBy: {
        lastSitemapSyncAt: "asc",
      },
      take: 20,
    });

    const results = [];
    for (const domain of activeDomains) {
      try {
        const res = await syncDomainSitemap(domain.id);
        results.push({
          domain: domain.canonicalDomain,
          ...res,
        });
      } catch (domainErr: any) {
        console.error(
          `[API crawler/sync-sitemaps] Failed sync for domain ${domain.canonicalDomain}:`,
          domainErr,
        );
        results.push({
          domain: domain.canonicalDomain,
          error: domainErr.message || "Domain sitemap sync failed",
        });
      }
    }

    console.log(
      JSON.stringify({
        event: "sitemaps_synced",
        syncedCount: results.length,
        timestamp: new Date().toISOString(),
      }),
    );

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

export async function GET(request: Request) {
  return handleSyncSitemaps(request);
}

export async function POST(request: Request) {
  return handleSyncSitemaps(request);
}
