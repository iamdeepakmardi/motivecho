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
    // Capped to 10 domains (Item 27) with concurrent execution to prevent Vercel 60s timeout
    const activeDomains = await prisma.domain.findMany({
      where: {
        crawlStatus: { not: "paused" },
      },
      select: { id: true, canonicalDomain: true, lastSitemapSyncAt: true },
      orderBy: {
        lastSitemapSyncAt: "asc",
      },
      take: 10,
    });

    const chunkSize = 5;
    const results: any[] = [];
    for (let i = 0; i < activeDomains.length; i += chunkSize) {
      const chunk = activeDomains.slice(i, i + chunkSize);
      const chunkResults = await Promise.allSettled(
        chunk.map(async (domain) => {
          try {
            const res = await syncDomainSitemap(domain.id);
            return {
              domain: domain.canonicalDomain,
              ...res,
            };
          } catch (domainErr: any) {
            console.error(
              `[API crawler/sync-sitemaps] Failed sync for domain ${domain.canonicalDomain}:`,
              domainErr,
            );
            return {
              domain: domain.canonicalDomain,
              error: domainErr.message || "Domain sitemap sync failed",
            };
          }
        }),
      );
      for (const cr of chunkResults) {
        if (cr.status === "fulfilled") {
          results.push(cr.value);
        } else {
          results.push({ error: cr.reason?.message || "Sync execution error" });
        }
      }
    }

    console.log(
      JSON.stringify({
        event: "sitemaps_synced",
        syncedCount: results.length,
        timestamp: new Date().toISOString(),
      }),
    );

    const allFailed = results.length > 0 && results.every((r) => r.error);
    const hasFailures = results.some((r) => r.error);
    const status = allFailed ? 500 : hasFailures ? 207 : 200;

    return NextResponse.json(
      {
        success: !allFailed,
        syncedCount: results.length,
        results,
      },
      { status },
    );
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
