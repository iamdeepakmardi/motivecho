import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import {
  MAX_SURFACES_PER_COMPETITOR,
  CRAWL_FREQUENCY,
} from "@/lib/constants/quotas";
import { normalizePageUrl } from "@/lib/utils/canonicalize";
import { inferPageCategory } from "@/lib/services/sitemap";
import { triggerWorkerCrawl } from "@/lib/services/pages";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: domainId } = await params;

  try {
    const body = await request.json();
    const { url } = body;

    if (!url || typeof url !== "string" || !url.trim()) {
      return NextResponse.json(
        { error: "Valid surface URL or path is required" },
        { status: 400 },
      );
    }

    const trackedDomain = await prisma.trackedDomain.findUnique({
      where: {
        userId_domainId: {
          userId: user.id,
          domainId,
        },
      },
      include: { domain: true },
    });

    if (!trackedDomain || trackedDomain.removedAt) {
      return NextResponse.json(
        { error: "You must track this competitor to add surfaces" },
        { status: 403 },
      );
    }

    // Check surface quota
    const currentActiveCount = await prisma.trackedPage.count({
      where: {
        userId: user.id,
        domainId,
      },
    });

    if (currentActiveCount >= MAX_SURFACES_PER_COMPETITOR) {
      return NextResponse.json(
        {
          error: `Surface quota reached (${currentActiveCount}/${MAX_SURFACES_PER_COMPETITOR}). You cannot monitor more than ${MAX_SURFACES_PER_COMPETITOR} surfaces for this competitor.`,
          code: "SURFACE_LIMIT_REACHED",
        },
        { status: 400 },
      );
    }

    // Normalize URL
    const canonical = trackedDomain.domain.canonicalDomain;
    let fullUrl = url.trim();
    if (fullUrl.startsWith("/")) {
      fullUrl = `https://${canonical}${fullUrl}`;
    } else if (
      !fullUrl.startsWith("http://") &&
      !fullUrl.startsWith("https://")
    ) {
      fullUrl = `https://${fullUrl}`;
    }

    const normUrl = normalizePageUrl(fullUrl, canonical);
    let pathname = "/";
    try {
      pathname = new URL(normUrl).pathname;
    } catch {
      pathname = "/";
    }
    const { pageType } = inferPageCategory(pathname);

    // Upsert or find Page
    let page = await prisma.page.findUnique({
      where: {
        domainId_url: {
          domainId,
          url: normUrl,
        },
      },
    });

    if (!page) {
      page = await prisma.page.create({
        data: {
          domainId,
          url: normUrl,
          pageType,
          crawlFrequency: CRAWL_FREQUENCY.DAILY,
          isDiscovered: false,
        },
      });
    } else if (page.isDiscovered) {
      page = await prisma.page.update({
        where: { id: page.id },
        data: {
          isDiscovered: false,
          lastCrawlStatus: "idle",
        },
      });
    }

    // Create or attach TrackedPage
    await prisma.trackedPage.upsert({
      where: {
        userId_pageId: {
          userId: user.id,
          pageId: page.id,
        },
      },
      update: {
        domainId,
        trackedDomainId: trackedDomain.id,
      },
      create: {
        userId: user.id,
        domainId,
        pageId: page.id,
        trackedDomainId: trackedDomain.id,
      },
    });

    // Dispatch crawl
    await triggerWorkerCrawl({
      domainId: trackedDomain.domain.id,
      canonicalDomain: trackedDomain.domain.canonicalDomain,
      domainName: trackedDomain.domain.name,
      pageId: page.id,
      url: page.url,
      pageType: page.pageType,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      page,
      message: `Now monitoring ${page.url}`,
    });
  } catch (error: any) {
    console.error("[API add surface] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to add surface" },
      { status: 500 },
    );
  }
}
