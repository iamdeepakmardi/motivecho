import { prisma } from "@/lib/prisma";
import {
  MAX_SURFACES_PER_COMPETITOR,
  CRAWL_FREQUENCY,
  DEFAULT_CRAWL_FREQUENCY_MINUTES,
  PAGE_PRIORITY,
  getPagePriority,
  getActiveSurfaceCrawlFrequency,
} from "@/lib/constants/quotas";

export { PAGE_PRIORITY, getPagePriority };

export interface CrawlJob {
  jobId: string;
  domainId: string;
  canonicalDomain: string;
  domainName: string;
  pageId: string;
  url: string;
  pageType: string;
  previousHash?: string | null;
  previousText?: string | null;
  previousScreenshotUrl?: string | null;
  relevancePrompt?: string;
}

/**
 * Triggers an immediate crawl of a page via the Cloudflare Crawler Worker
 */
export async function triggerWorkerCrawl(params: {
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

  try {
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
  } catch (err) {
    console.warn("[Crawler Worker Dispatch Warning]:", err);
  }
}

/**
 * Priority-Driven Crawl Selection:
 * Retrieves active monitored pages (isDiscovered: false) due for crawling.
 * Pages within each domain are strictly ordered by priority score descending
 * (pricing: 98, changelog_hub: 95, homepage: 90, etc.), tie-broken by lastCrawledAt ascending (nulls first).
 * Enforces per-domain budget cap and overall batchLimit.
 */
export async function getActivePagesForCrawling({
  maxPerDomain = 10,
  batchLimit = 50,
}: {
  maxPerDomain?: number;
  batchLimit?: number;
} = {}): Promise<CrawlJob[]> {
  const now = new Date();

  // Query only actively monitored pages (catalog pages are shielded)
  const candidatePages = await prisma.page.findMany({
    where: {
      isDiscovered: false,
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
  });

  // Filter pages due based on crawlFrequency (in minutes) with error backoff
  const duePages = candidatePages.filter((page) => {
    if (!page.lastCrawledAt) return true;

    // Cooldown backoff for surfaces with persistent auth or 404 errors to preserve crawl budget
    let effectiveFrequency = page.crawlFrequency;
    if (
      page.lastCrawlStatus === "auth_required" ||
      page.lastCrawlStatus === "not_found"
    ) {
      // 7-day backoff (10,080 minutes) to avoid burning browser crawl budget on permanently blocked / missing pages
      effectiveFrequency = Math.max(page.crawlFrequency, 10080);
    }

    const elapsedMinutes =
      (now.getTime() - new Date(page.lastCrawledAt).getTime()) / 60000;
    return elapsedMinutes >= effectiveFrequency;
  });

  // Group due pages by domain
  const pagesByDomain = new Map<string, typeof duePages>();
  for (const page of duePages) {
    const dId = page.domainId;
    if (!pagesByDomain.has(dId)) {
      pagesByDomain.set(dId, []);
    }
    pagesByDomain.get(dId)!.push(page);
  }

  // For each domain: sort by priority descending (tie-broken by lastCrawledAt ascending / nulls first), slice maxPerDomain
  const selectedPages: typeof duePages = [];

  for (const [, pages] of pagesByDomain.entries()) {
    pages.sort((a, b) => {
      const priorityDiff =
        getPagePriority(b.pageType) - getPagePriority(a.pageType);
      if (priorityDiff !== 0) return priorityDiff;

      // Tie-breaker: lastCrawledAt ascending (nulls first so newly added pages crawl immediately)
      if (!a.lastCrawledAt && b.lastCrawledAt) return -1;
      if (a.lastCrawledAt && !b.lastCrawledAt) return 1;
      if (!a.lastCrawledAt && !b.lastCrawledAt) return 0;
      return (
        new Date(a.lastCrawledAt!).getTime() -
        new Date(b.lastCrawledAt!).getTime()
      );
    });

    selectedPages.push(...pages.slice(0, maxPerDomain));
  }

  // Global sort: prioritize highest value jobs across all domains if overall batch exceeds batchLimit
  selectedPages.sort((a, b) => {
    const priorityDiff =
      getPagePriority(b.pageType) - getPagePriority(a.pageType);
    if (priorityDiff !== 0) return priorityDiff;
    if (!a.lastCrawledAt && b.lastCrawledAt) return -1;
    if (a.lastCrawledAt && !b.lastCrawledAt) return 1;
    return 0;
  });

  const finalBatch = selectedPages.slice(0, batchLimit);

  return finalBatch.map((page) => ({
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
}

/**
 * Promotes an unmetered Radar Vault Catalog page (isDiscovered: true)
 * to an active monitored surface (isDiscovered: false).
 * Enforces MAX_SURFACES_PER_COMPETITOR server-side.
 */
export async function promoteVaultPageToMonitored(
  pageId: string,
  userId: string,
) {
  const page = await prisma.page.findUnique({
    where: { id: pageId },
    include: {
      domain: {
        include: {
          trackedBy: {
            where: { userId, removedAt: null },
          },
        },
      },
    },
  });

  if (!page) {
    throw new Error("Page not found");
  }

  if (!page.domain.trackedBy || page.domain.trackedBy.length === 0) {
    throw new Error("You must track this competitor to monitor its surfaces");
  }

  // If already active, return early
  if (!page.isDiscovered) {
    return {
      success: true,
      page,
      message: "Page is already being actively monitored",
    };
  }

  // Check competitor surface quota server-side
  const currentActiveCount = await prisma.page.count({
    where: {
      domainId: page.domainId,
      isDiscovered: false,
    },
  });

  if (currentActiveCount >= MAX_SURFACES_PER_COMPETITOR) {
    throw new Error(
      `Surface quota reached (${currentActiveCount}/${MAX_SURFACES_PER_COMPETITOR}). You cannot monitor more than ${MAX_SURFACES_PER_COMPETITOR} active surfaces for this competitor. Demote an existing surface to monitor this one.`,
    );
  }

  // Update page to active monitored surface with tiered crawl frequency (60m hubs, 360m secondary)
  const targetFrequency = getActiveSurfaceCrawlFrequency(page.pageType);
  const updatedPage = await prisma.page.update({
    where: { id: pageId },
    data: {
      isDiscovered: false,
      crawlFrequency: targetFrequency,
      lastCrawlStatus: "idle",
    },
  });

  // Trigger worker crawl immediately for initial snapshot capture
  await triggerWorkerCrawl({
    domainId: page.domain.id,
    canonicalDomain: page.domain.canonicalDomain,
    domainName: page.domain.name,
    pageId: updatedPage.id,
    url: updatedPage.url,
    pageType: updatedPage.pageType,
  }).catch((err) => console.warn("[Immediate Crawl Dispatch Error]:", err));

  return {
    success: true,
    page: updatedPage,
    activeCount: currentActiveCount + 1,
    message: `Now monitoring ${updatedPage.url}`,
  };
}

/**
 * Demotes an active monitored surface (isDiscovered: false)
 * back to the unmetered Radar Vault Catalog (isDiscovered: true).
 * Preserves all historical snapshots and diffs.
 */
export async function demoteMonitoredPageToVault(
  pageId: string,
  userId: string,
) {
  const page = await prisma.page.findUnique({
    where: { id: pageId },
    include: {
      domain: {
        include: {
          trackedBy: {
            where: { userId, removedAt: null },
          },
        },
      },
    },
  });

  if (!page) {
    throw new Error("Page not found");
  }

  if (!page.domain.trackedBy || page.domain.trackedBy.length === 0) {
    throw new Error("You must track this competitor to manage its surfaces");
  }

  // If already in catalog, return early
  if (page.isDiscovered) {
    return {
      success: true,
      page,
      message: "Page is already in the Radar Vault catalog",
    };
  }

  // Revert page to discovered catalog status while preserving snapshots
  const updatedPage = await prisma.page.update({
    where: { id: pageId },
    data: {
      isDiscovered: true,
      crawlFrequency: CRAWL_FREQUENCY.DAILY,
      lastCrawlStatus: "idle",
    },
  });

  return {
    success: true,
    page: updatedPage,
    message: `Stopped monitoring ${updatedPage.url}. Historical snapshots remain safely stored in the Vault.`,
  };
}

/**
 * Retrieves tracked domains with only actively monitored surfaces (isDiscovered: false)
 * and the count of catalog surfaces in the Radar Vault.
 */
export async function getUserMonitoredDomains(userId: string) {
  const tracked = await prisma.trackedDomain.findMany({
    where: {
      userId,
      removedAt: null,
    },
    include: {
      domain: {
        include: {
          pages: {
            where: { isDiscovered: false },
            select: {
              id: true,
              url: true,
              pageType: true,
              crawlFrequency: true,
              lastCrawlStatus: true,
              lastCrawledAt: true,
            },
          },
          _count: {
            select: {
              changes: true,
            },
          },
        },
      },
    },
    orderBy: { addedAt: "desc" },
  });

  return tracked;
}

/**
 * Retrieves detail view for a competitor, returning active monitored surfaces
 * with snapshots, plus the unmetered Radar Vault Catalog pages.
 */
export async function getCompetitorSurfacesDetail(
  domainId: string,
  userId: string,
) {
  const tracking = await prisma.trackedDomain.findUnique({
    where: {
      userId_domainId: {
        userId,
        domainId,
      },
    },
    select: {
      relevancePrompt: true,
      relevanceThreshold: true,
      removedAt: true,
    },
  });

  if (!tracking || tracking.removedAt) {
    throw new Error("Competitor not tracked by user");
  }

  const [domain, activePages, catalogPages, catalogCount] = await Promise.all([
    prisma.domain.findUnique({
      where: { id: domainId },
    }),
    prisma.page.findMany({
      where: { domainId, isDiscovered: false },
      include: {
        snapshots: {
          take: 5,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            createdAt: true,
            screenshotUrl: true,
            httpStatus: true,
            sha256Hash: true,
          },
        },
      },
    }),
    prisma.page.findMany({
      where: { domainId, isDiscovered: true },
      include: {
        snapshots: {
          take: 1,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            createdAt: true,
            screenshotUrl: true,
            httpStatus: true,
          },
        },
      },
      orderBy: { url: "asc" },
      take: 500,
    }),
    prisma.page.count({
      where: {
        domainId,
        isDiscovered: true,
      },
    }),
  ]);

  if (!domain) {
    throw new Error("Competitor domain not found");
  }

  // Priority-sort active and catalog pages
  activePages.sort(
    (a, b) => getPagePriority(b.pageType) - getPagePriority(a.pageType),
  );
  catalogPages.sort(
    (a, b) => getPagePriority(b.pageType) - getPagePriority(a.pageType),
  );

  return {
    domain,
    tracking,
    activePages,
    catalogPages,
    catalogCount,
    maxSurfacesAllowed: MAX_SURFACES_PER_COMPETITOR,
  };
}
