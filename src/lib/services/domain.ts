import { prisma } from "@/lib/prisma";
import { canonicalizeDomain, formatDomainName, getStandardPageUrl } from "@/lib/utils/canonicalize";

export interface EnrollDomainParams {
  userId: string;
  rawDomain: string;
  pageTypes?: string[];
}

export interface EnrollResult {
  success: boolean;
  domain: {
    id: string;
    canonicalDomain: string;
    name: string;
    crawlStatus: string;
  };
  backfilledPagesCount: number;
  message: string;
}

export async function enrollDomainForUser({
  userId,
  rawDomain,
  pageTypes = ["pricing", "changelog", "homepage"],
}: EnrollDomainParams): Promise<EnrollResult> {
  const canonical = canonicalizeDomain(rawDomain);
  if (!canonical || !canonical.includes(".")) {
    throw new Error("Please enter a valid company domain name (e.g. stripe.com or notion.so)");
  }

  // 1. Quota Enforcement: Check user plan limits
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { plan: true },
  });

  const activeTrackedCount = await prisma.trackedDomain.count({
    where: { userId, removedAt: null },
  });

  const maxAllowed = user?.plan === "pro" ? 25 : 2;
  if (activeTrackedCount >= maxAllowed) {
    throw new Error(
      `Plan limit reached (${activeTrackedCount}/${maxAllowed} competitors). Upgrade to Pro to track up to 25 competitors with hourly crawls.`,
    );
  }

  const domainName = formatDomainName(canonical);

  // 2. Lookup existing Domain (Single source of truth)
  let domain = await prisma.domain.findUnique({
    where: { canonicalDomain: canonical },
    include: {
      pages: {
        include: {
          snapshots: {
            take: 1,
            orderBy: { createdAt: "desc" },
          },
        },
      },
    },
  });

  let backfilledPagesCount = 0;
  let isNewDomain = false;

  if (domain) {
    // Domain already exists in Motivecho's global Radar Vault!
    // Attach user via TrackedDomain
    const existingTracking = await prisma.trackedDomain.findUnique({
      where: {
        userId_domainId: {
          userId,
          domainId: domain.id,
        },
      },
    });

    if (existingTracking) {
      if (existingTracking.removedAt) {
        // Restore soft-deleted tracking
        await prisma.trackedDomain.update({
          where: { id: existingTracking.id },
          data: {
            removedAt: null,
            trackedPageTypes: pageTypes,
          },
        });
      }
    } else {
      await prisma.trackedDomain.create({
        data: {
          userId,
          domainId: domain.id,
          trackedPageTypes: pageTypes,
        },
      });
    }

    // Check for existing pages with snapshot history (Vault backfill!)
    const existingPageTypes = new Set(domain.pages.map((p) => p.pageType));
    backfilledPagesCount = domain.pages.filter((p) => p.snapshots.length > 0).length;

    // Create any missing requested pages
    for (const pageType of pageTypes) {
      if (!existingPageTypes.has(pageType)) {
        await prisma.page.create({
          data: {
            domainId: domain.id,
            url: getStandardPageUrl(canonical, pageType),
            pageType,
            crawlFrequency: user?.plan === "pro" ? 60 : 1440,
          },
        });
        // Dispatch targeted crawl to Cloudflare Worker
        await triggerWorkerCrawl({
          domainId: domain.id,
          canonicalDomain: canonical,
          domainName,
          pageId: "",
          url: getStandardPageUrl(canonical, pageType),
          pageType,
        }).catch((err) => console.warn("[Crawler Dispatch Warning]:", err));
      }
    }
  } else {
    // Brand new domain: create Domain and initialize pages
    isNewDomain = true;
    domain = await prisma.domain.create({
      data: {
        canonicalDomain: canonical,
        name: domainName,
        crawlStatus: "crawling",
        trackedBy: {
          create: {
            userId,
            trackedPageTypes: pageTypes,
          },
        },
        pages: {
          create: pageTypes.map((type) => ({
            url: getStandardPageUrl(canonical, type),
            pageType: type,
            crawlFrequency: user?.plan === "pro" ? 60 : 1440,
          })),
        },
      },
      include: {
        pages: {
          include: {
            snapshots: true,
          },
        },
      },
    });

    // Trigger crawl for all newly created pages
    for (const page of domain.pages) {
      await triggerWorkerCrawl({
        domainId: domain.id,
        canonicalDomain: canonical,
        domainName,
        pageId: page.id,
        url: page.url,
        pageType: page.pageType,
      }).catch((err) => console.warn("[Crawler Dispatch Warning]:", err));
    }
  }

  // Recalculate crawl frequencies across all pages for this domain
  await recalculateDomainCrawlFrequency(domain.id);

  return {
    success: true,
    domain: {
      id: domain.id,
      canonicalDomain: domain.canonicalDomain,
      name: domain.name,
      crawlStatus: domain.crawlStatus,
    },
    backfilledPagesCount,
    message: isNewDomain
      ? `Started initial crawl for ${domainName}. Intelligence will populate shortly.`
      : `Attached to ${domainName}. Instant backfill unlocked ${backfilledPagesCount} historical page snapshots!`,
  };
}

export async function untrackDomainForUser(userId: string, domainId: string) {
  const record = await prisma.trackedDomain.findUnique({
    where: {
      userId_domainId: {
        userId,
        domainId,
      },
    },
  });

  if (!record) {
    throw new Error("Competitor not found in your tracked list");
  }

  // Soft untrack
  await prisma.trackedDomain.update({
    where: { id: record.id },
    data: { removedAt: new Date() },
  });

  // Check if any active users still track this domain
  const activeTrackers = await prisma.trackedDomain.count({
    where: { domainId, removedAt: null },
  });

  if (activeTrackers === 0) {
    // Freeze crawling schedule, but preserve all historical snapshots
    await prisma.domain.update({
      where: { id: domainId },
      data: { crawlStatus: "paused" },
    });
  } else {
    // Recalculate frequencies
    await recalculateDomainCrawlFrequency(domainId);
  }

  return { success: true };
}

async function recalculateDomainCrawlFrequency(domainId: string) {
  const activeTrackers = await prisma.trackedDomain.findMany({
    where: { domainId, removedAt: null },
    include: {
      user: {
        select: { plan: true },
      },
    },
  });

  // If any tracker is pro, crawl hourly (60m). Otherwise daily (1440m).
  const hasPro = activeTrackers.some((t) => t.user.plan === "pro");
  const freq = hasPro ? 60 : 1440;

  await prisma.page.updateMany({
    where: { domainId },
    data: { crawlFrequency: freq },
  });
}

async function triggerWorkerCrawl(params: {
  domainId: string;
  canonicalDomain: string;
  domainName: string;
  pageId: string;
  url: string;
  pageType: string;
}) {
  const crawlerUrl =
    process.env.INTERNAL_CRAWLER_URL ||
    "https://motivecho-crawler.deepakmardi22.workers.dev";
  const secret = process.env.INTERNAL_API_SECRET;

  await fetch(`${crawlerUrl}/crawl`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${secret || ""}`,
    },
    body: JSON.stringify({
      jobId: `crawl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      domainId: params.domainId,
      canonicalDomain: params.canonicalDomain,
      domainName: params.domainName,
      pageId: params.pageId,
      url: params.url,
      pageType: params.pageType,
    }),
    signal: AbortSignal.timeout(15000),
  });
}
