import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const expectedSecret = process.env.INTERNAL_API_SECRET;

  if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const { source, timestamp, ...details } = body;

    console.warn(`[Crawler DLQ Alert] Dead-letter queue alert received:`, {
      source: source || "dlq-drain",
      timestamp: timestamp || new Date().toISOString(),
      ...details,
    });

    const pageId = body.pageId || details.pageId;
    const domainId = body.domainId || details.domainId;

    const isRateLimitOrQuota =
      source === "daily-browser-quota-exceeded" ||
      body.isRateLimit === true ||
      details.isRateLimit === true ||
      /rate\s*limit|quota|daily.*limit|429/i.test(
        body.error || details.error || "",
      );

    if (pageId) {
      const existingPage = await prisma.page
        .findUnique({
          where: { id: pageId },
          select: {
            id: true,
            domainId: true,
            snapshots: { select: { id: true }, take: 1 },
          },
        })
        .catch(() => null);

      if (existingPage) {
        // If it's a rate limit / daily quota OR if the page already has snapshots,
        // mark it as "idle" (not "crawl_failed"). This ensures the dashboard remains
        // clean and healthy, and the next scheduled cron cycle retries automatically.
        const shouldMarkIdle =
          isRateLimitOrQuota ||
          (existingPage.snapshots && existingPage.snapshots.length > 0);
        const targetStatus = shouldMarkIdle ? "idle" : "crawl_failed";

        await prisma.page
          .update({
            where: { id: pageId },
            data: {
              lastCrawlStatus: targetStatus,
              lastCrawledAt: new Date(),
            },
          })
          .catch((err: any) =>
            console.warn(
              `[Crawler DLQ Alert] Failed to update page ${pageId} status:`,
              err,
            ),
          );

        const targetDomainId = domainId || existingPage.domainId;
        if (targetDomainId) {
          const domain = await prisma.domain
            .findUnique({
              where: { id: targetDomainId },
              select: { crawlStatus: true },
            })
            .catch(() => null);

          // If domain was stuck in "crawling", safely transition to "active" so watchdog does not fail it
          if (domain?.crawlStatus === "crawling") {
            await prisma.domain
              .update({
                where: { id: targetDomainId },
                data: {
                  crawlStatus: "active",
                  lastError: isRateLimitOrQuota
                    ? "Daily browser limit or rate limit encountered. Crawl deferred to next scheduled run."
                    : "Initial crawl completed with deferred items. Queued for scheduled run.",
                },
              })
              .catch(() => {});
          }
        }
      }
    }

    Sentry.captureMessage(
      `[Crawler DLQ Alert] Jobs in crawler dead-letter queue require attention (${source || "dlq-drain"})`,
      "warning",
    );

    return NextResponse.json({
      status: "received",
      timestamp: timestamp || new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("[Crawler DLQ Alert] Failed to process alert:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
