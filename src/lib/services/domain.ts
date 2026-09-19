import { prisma } from "@/lib/prisma";
import { canonicalizeDomain, formatDomainName, getStandardPageUrl } from "@/lib/utils/canonicalize";

export interface PageSelection {
  url: string;
  pageType: string;
}

export interface EnrollDomainParams {
  userId: string;
  rawDomain: string;
  pageTypes?: string[];
  pages?: PageSelection[];
  selectedPages?: PageSelection[];
  allDiscoveredPages?: PageSelection[];
  sitemapUrl?: string | null;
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

export interface BatchEnrollParams {
  userId: string;
  items: Omit<EnrollDomainParams, "userId">[];
}

export interface BatchEnrollResult {
  success: boolean;
  results: EnrollResult[];
  totalEnrolled: number;
  totalBackfilledPages: number;
  message: string;
}

export async function enrollDomainForUser({
  userId,
  rawDomain,
  pageTypes,
  pages,
  selectedPages,
  allDiscoveredPages,
  sitemapUrl,
}: EnrollDomainParams): Promise<EnrollResult> {
  const canonical = canonicalizeDomain(rawDomain);
  if (!canonical || !canonical.includes(".")) {
    throw new Error("Please enter a valid company domain name (e.g. stripe.com or notion.so)");
  }

  // 1. Determine user's active monitoring pages vs. full Vault sitemap catalog
  const userActivePages: PageSelection[] =
    selectedPages && selectedPages.length > 0
      ? selectedPages
      : pages && pages.length > 0
        ? pages
        : (pageTypes && pageTypes.length > 0 ? pageTypes : ["pricing", "changelog", "homepage"]).map(
            (type) => ({
              url: getStandardPageUrl(canonical, type),
              pageType: type,
            }),
          );

  // Combine user selections with all discovered sitemap pages into full Vault catalog
  const catalogMap = new Map<string, PageSelection>();

  // Add all discovered sitemap pages first (Radar Vault complete directory)
  if (allDiscoveredPages && allDiscoveredPages.length > 0) {
    for (const p of allDiscoveredPages) {
      catalogMap.set(p.url, p);
    }
  }

  // Add/override with user active selections
  for (const p of userActivePages) {
    catalogMap.set(p.url, p);
  }

  const fullVaultPages = Array.from(catalogMap.values());
  const activeUrlsSet = new Set(userActivePages.map((p) => p.url));
  const userActivePageTypes = Array.from(new Set(userActivePages.map((p) => p.pageType)));

  // 2. Quota Enforcement: Check user plan limits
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

  // 3. Lookup existing Domain in Vault (Single source of truth)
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
    // Update sitemapUrl if provided and not yet stored
    if (sitemapUrl && !domain.sitemapUrl) {
      await prisma.domain.update({
        where: { id: domain.id },
        data: { sitemapUrl },
      });
    }

    // Attach user via TrackedDomain with their specific page focus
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
            trackedPageTypes: userActivePageTypes,
          },
        });
      }
    } else {
      await prisma.trackedDomain.create({
        data: {
          userId,
          domainId: domain.id,
          trackedPageTypes: userActivePageTypes,
        },
      });
    }

    // Check for existing pages with snapshot history (Vault backfill!)
    const existingUrls = new Set(domain.pages.map((p) => p.url));
    backfilledPagesCount = domain.pages.filter(
      (p) => activeUrlsSet.has(p.url) && p.snapshots.length > 0,
    ).length;

    // Create all missing catalog pages in the Vault
    for (const pageItem of fullVaultPages) {
      if (!existingUrls.has(pageItem.url)) {
        const isActive = activeUrlsSet.has(pageItem.url);
        const createdPage = await prisma.page.create({
          data: {
            domainId: domain.id,
            url: pageItem.url,
            pageType: pageItem.pageType,
            crawlFrequency: isActive && user?.plan === "pro" ? 60 : 1440,
            isDiscovered: !isActive,
          },
        });

        // Immediately crawl user active pages
        if (isActive) {
          await triggerWorkerCrawl({
            domainId: domain.id,
            canonicalDomain: canonical,
            domainName,
            pageId: createdPage.id,
            url: pageItem.url,
            pageType: pageItem.pageType,
          }).catch((err) => console.warn("[Crawler Dispatch Warning]:", err));
        }
      }
    }
  } else {
    // Brand new domain: create Domain and initialize full Vault sitemap directory
    isNewDomain = true;
    domain = await prisma.domain.create({
      data: {
        canonicalDomain: canonical,
        name: domainName,
        sitemapUrl: sitemapUrl || null,
        crawlStatus: "crawling",
        trackedBy: {
          create: {
            userId,
            trackedPageTypes: userActivePageTypes,
          },
        },
        pages: {
          create: fullVaultPages.map((item) => {
            const isActive = activeUrlsSet.has(item.url);
            return {
              url: item.url,
              pageType: item.pageType,
              crawlFrequency: isActive && user?.plan === "pro" ? 60 : 1440,
              isDiscovered: !isActive,
            };
          }),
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

    // Immediately trigger initial crawl for the user's active pages
    for (const page of domain.pages) {
      if (activeUrlsSet.has(page.url)) {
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

export async function enrollMultipleDomainsForUser({
  userId,
  items,
}: BatchEnrollParams): Promise<BatchEnrollResult> {
  if (!items || items.length === 0) {
    throw new Error("No domains provided for enrollment");
  }

  // Quota enforcement across the entire batch
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { plan: true },
  });

  const activeTrackedCount = await prisma.trackedDomain.count({
    where: { userId, removedAt: null },
  });

  const maxAllowed = user?.plan === "pro" ? 25 : 2;
  if (activeTrackedCount + items.length > maxAllowed) {
    throw new Error(
      `Plan limit would be exceeded. You currently track ${activeTrackedCount}/${maxAllowed} competitors and cannot add ${items.length} more. Upgrade to Pro to track up to 25 competitors.`,
    );
  }

  const results: EnrollResult[] = [];
  let totalBackfilled = 0;

  for (const item of items) {
    const res = await enrollDomainForUser({
      userId,
      ...item,
    });
    results.push(res);
    totalBackfilled += res.backfilledPagesCount;
  }

  const domainNames = results.map((r) => r.domain.name).join(" and ");

  return {
    success: true,
    results,
    totalEnrolled: results.length,
    totalBackfilledPages: totalBackfilled,
    message:
      totalBackfilled > 0
        ? `Successfully activated ${domainNames} on your radar with ${totalBackfilled} historical screenshots backfilled!`
        : `Successfully activated ${domainNames} on your radar. Autonomous crawling initiated!`,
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
  previousHash?: string | null;
  previousText?: string | null;
  previousScreenshotUrl?: string | null;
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
      previousHash: params.previousHash || undefined,
      previousText: params.previousText || undefined,
      previousScreenshotUrl: params.previousScreenshotUrl || undefined,
    }),
    signal: AbortSignal.timeout(15000),
  });
}
