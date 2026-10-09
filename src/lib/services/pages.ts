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
  suppressedHash?: string | null;
  renderPipeline?: "fetch" | "browser" | null;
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
  suppressedHash?: string | null;
  renderPipeline?: "fetch" | "browser" | null;
  delaySeconds?: number;
}): Promise<{ success: boolean; error?: string }> {
  const crawlerUrl =
    process.env.INTERNAL_CRAWLER_URL ||
    "https://motivecho-crawler.deepakmardi22.workers.dev";
  const secret = process.env.INTERNAL_API_SECRET;

  try {
    const res = await fetch(`${crawlerUrl}/crawl`, {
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
        previousText: params.previousText
          ? params.previousText.slice(0, 25000)
          : undefined,
        previousScreenshotUrl: params.previousScreenshotUrl || undefined,
        suppressedHash: params.suppressedHash || undefined,
        renderPipeline: params.renderPipeline || undefined,
        delaySeconds: params.delaySeconds,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const errorMsg = `Crawler worker returned ${res.status}: ${errText}`;
      console.warn("[Crawler Worker Dispatch Error]:", errorMsg);
      return { success: false, error: errorMsg };
    }

    return { success: true };
  } catch (err: any) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.warn("[Crawler Worker Dispatch Warning]:", errorMsg);
    return { success: false, error: errorMsg };
  }
}

/**
 * Priority-Driven Crawl Selection:
 * Retrieves active monitored pages (isDiscovered: false) due for crawling.
 * Pages within each domain are strictly ordered with dynamic priority aging
 * (overdue surfaces gain priority points to prevent starvation by pricing hubs),
 * tie-broken by lastCrawledAt ascending (nulls first).
 * Excludes extractedText from initial candidate query to prevent Vercel memory/timeouts (Item 12).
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
  // NOTE (Item 12): extractedText is NOT selected here across all candidate pages to protect memory & avoid 30s timeouts
  const candidatePages = await prisma.page.findMany({
    where: {
      isDiscovered: false,
      domain: {
        crawlStatus: { notIn: ["paused", "failed"] },
      },
    },
    include: {
      domain: {
        select: {
          id: true,
          canonicalDomain: true,
          name: true,
          trackedBy: {
            where: { removedAt: null },
            select: { userId: true, relevancePrompt: true },
          },
        },
      },
      snapshots: {
        take: 3,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          sha256Hash: true,
          screenshotUrl: true,
          httpStatus: true,
        },
      },
    },
  });

  // Filter pages due based on crawlFrequency (in minutes) with error backoff
  const duePages = candidatePages.filter((page) => {
    if (!page.lastCrawledAt) return true;

    const elapsedMinutes =
      (now.getTime() - new Date(page.lastCrawledAt).getTime()) / 60000;

    // Fast recovery for active pages with no initial screenshot (retries every 15 min instead of 24h)
    const hasNoBaselineScreenshot =
      page.snapshots.length === 0 || !page.snapshots[0]?.screenshotUrl;
    if (
      hasNoBaselineScreenshot &&
      elapsedMinutes >= 15 &&
      page.lastCrawlStatus !== "not_found" &&
      page.lastCrawlStatus !== "auth_required" &&
      page.lastCrawlStatus !== "crawl_failed"
    ) {
      return true;
    }

    // Cooldown backoff for surfaces with persistent auth, 404s, or temporary crawl failures
    let effectiveFrequency = page.crawlFrequency;
    if (page.lastCrawlStatus === "auth_required") {
      // Stepped backoff for genuine 401 login walls:
      // 1st 401 = 24 hours (1440 min)
      // 2+ consecutive 401s = 7 days (10080 min)
      let consecutive401s = 0;
      for (const s of page.snapshots) {
        if (s.httpStatus === 401) consecutive401s++;
        else break;
      }
      const backoffMinutes = consecutive401s <= 1 ? 1440 : 10080;
      effectiveFrequency = Math.max(page.crawlFrequency, backoffMinutes);
    } else if (page.lastCrawlStatus === "crawl_failed") {
      // Short 2-hour backoff (120 min) for transient crawl failure / bot challenge / 429
      effectiveFrequency = Math.max(page.crawlFrequency, 120);
    } else if (page.lastCrawlStatus === "not_found") {
      // Stepped backoff for 404s:
      // 1st 404 = 6 hours (360 min) — protects against temporary deployment blips
      // 2nd consecutive 404 = 24 hours (1,440 min)
      // 3+ consecutive 404s = 7 days (10080 min) — dead links / deleted surfaces
      let consecutive404s = 0;
      for (const s of page.snapshots) {
        if (s.httpStatus === 404) consecutive404s++;
        else break;
      }
      const backoffMinutes =
        consecutive404s <= 1 ? 360 : consecutive404s === 2 ? 1440 : 10080;
      effectiveFrequency = Math.max(page.crawlFrequency, backoffMinutes);
    }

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

  // Sort pages within each domain with dynamic priority aging (Item 9)
  // and cap each domain to maxPerDomain
  const domainQueues = new Map<string, typeof duePages>();
  for (const [dId, pages] of pagesByDomain.entries()) {
    pages.sort((a, b) => {
      // Dynamic priority aging: factor elapsed hours since lastCrawledAt
      // Overdue surfaces gain priority points (up to +40) so secondary pages do not starve behind hubs
      const aElapsedHours = a.lastCrawledAt
        ? (now.getTime() - new Date(a.lastCrawledAt).getTime()) / 3600000
        : 72; // un-crawled treated as 72h overdue
      const bElapsedHours = b.lastCrawledAt
        ? (now.getTime() - new Date(b.lastCrawledAt).getTime()) / 3600000
        : 72;

      const aScore =
        getPagePriority(a.pageType) +
        Math.min(40, Math.floor(aElapsedHours * 2));
      const bScore =
        getPagePriority(b.pageType) +
        Math.min(40, Math.floor(bElapsedHours * 2));

      const priorityDiff = bScore - aScore;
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

    domainQueues.set(dId, pages.slice(0, maxPerDomain));
  }

  // Tenant Fairness (Item 16): Group domains by primary tenant (user)
  // Rotate tenants deterministically by current hour to prevent starvation of later tenants
  interface TenantState {
    tenantId: string;
    domainIds: string[];
    domainCursor: number;
  }

  const tenantMap = new Map<string, TenantState>();
  for (const [dId, pages] of domainQueues.entries()) {
    const domain = pages[0]?.domain;
    const tenantId =
      domain?.trackedBy && domain.trackedBy.length > 0
        ? domain.trackedBy[0].userId
        : `domain_${dId}`;

    if (!tenantMap.has(tenantId)) {
      tenantMap.set(tenantId, {
        tenantId,
        domainIds: [],
        domainCursor: 0,
      });
    }
    tenantMap.get(tenantId)!.domainIds.push(dId);
  }

  // Multi-tier round-robin: Interleave across tenants, rotated by current hour
  const finalBatch: typeof duePages = [];
  const rawTenants = Array.from(tenantMap.values());
  const tenantOffset =
    rawTenants.length > 0
      ? Math.floor(now.getTime() / (1000 * 60 * 60)) % rawTenants.length
      : 0;
  const tenants = [
    ...rawTenants.slice(tenantOffset),
    ...rawTenants.slice(0, tenantOffset),
  ];

  let hasRemaining = true;
  while (finalBatch.length < batchLimit && hasRemaining) {
    hasRemaining = false;

    for (const tenant of tenants) {
      if (finalBatch.length >= batchLimit) break;

      const initialCursor = tenant.domainCursor;
      for (let i = 0; i < tenant.domainIds.length; i++) {
        const domainIdx = (initialCursor + i) % tenant.domainIds.length;
        const dId = tenant.domainIds[domainIdx];
        const queue = domainQueues.get(dId);

        if (queue && queue.length > 0) {
          const nextJob = queue.shift()!;
          finalBatch.push(nextJob);
          tenant.domainCursor = (domainIdx + 1) % tenant.domainIds.length;
          break;
        }
      }

      // Check if this tenant still has pages in any domain queue
      for (const dId of tenant.domainIds) {
        if ((domainQueues.get(dId)?.length || 0) > 0) {
          hasRemaining = true;
          break;
        }
      }
    }
  }

  // Resolve baseline snapshot IDs for the selected finalBatch pages.
  // CRITICAL: Ensure previousHash, previousText, and previousScreenshotUrl ALWAYS
  // originate from the exact same snapshot record (preventing diff base and hash base drift).
  // If page.lastSha256 is present, find the snapshot matching lastSha256; fallback to snapshots[0].
  const baselineSnapIdByPageId = new Map<string, string>();
  const missingPageIds: string[] = [];

  for (const p of finalBatch) {
    if (!p.lastSha256) {
      if (p.snapshots[0]?.id) {
        baselineSnapIdByPageId.set(p.id, p.snapshots[0].id);
      }
      continue;
    }
    const matchingSnap = p.snapshots.find((s) => s.sha256Hash === p.lastSha256);
    if (matchingSnap) {
      baselineSnapIdByPageId.set(p.id, matchingSnap.id);
    } else {
      missingPageIds.push(p.id);
    }
  }

  if (missingPageIds.length > 0) {
    const missingPages = finalBatch.filter((p) => missingPageIds.includes(p.id));
    await Promise.all(
      missingPages.map(async (p) => {
        const found = await prisma.snapshot.findFirst({
          where: { pageId: p.id, sha256Hash: p.lastSha256! },
          orderBy: { createdAt: "desc" },
          select: { id: true },
        });
        if (found) {
          baselineSnapIdByPageId.set(p.id, found.id);
        } else if (p.snapshots[0]?.id) {
          baselineSnapIdByPageId.set(p.id, p.snapshots[0].id);
        }
      }),
    );
  }

  const targetSnapshotIds = Array.from(baselineSnapIdByPageId.values());
  const snapshotDataMap = new Map<
    string,
    { sha256Hash: string; extractedText: string; screenshotUrl: string | null }
  >();

  if (targetSnapshotIds.length > 0) {
    const snapshotsWithText = await prisma.snapshot.findMany({
      where: { id: { in: targetSnapshotIds } },
      select: {
        id: true,
        sha256Hash: true,
        extractedText: true,
        screenshotUrl: true,
      },
    });
    for (const snap of snapshotsWithText) {
      snapshotDataMap.set(snap.id, {
        sha256Hash: snap.sha256Hash,
        extractedText: snap.extractedText || "",
        screenshotUrl: snap.screenshotUrl || null,
      });
    }
  }

  return finalBatch.map((page) => {
    const snapId = baselineSnapIdByPageId.get(page.id);
    const snapData = snapId ? snapshotDataMap.get(snapId) : null;
    return {
      jobId: `job-${page.id}-${Date.now()}`,
      domainId: page.domain.id,
      canonicalDomain: page.domain.canonicalDomain,
      domainName: page.domain.name,
      pageId: page.id,
      url: page.url,
      pageType: page.pageType,
      previousHash: snapData?.sha256Hash || page.lastSha256 || null,
      previousText: snapData?.extractedText
        ? snapData.extractedText.slice(0, 25000)
        : null,
      previousScreenshotUrl: snapData?.screenshotUrl || null,
      suppressedHash: page.suppressedSha256 || null,
      renderPipeline: (page.renderPipeline as "fetch" | "browser" | null) || null,
      relevancePrompt:
        page.domain.trackedBy?.find((t) => t.relevancePrompt)
          ?.relevancePrompt || undefined,
    };
  });
}

/**
 * Promotes an unmetered catalog page
 * to an active monitored surface for the user.
 * Enforces MAX_SURFACES_PER_COMPETITOR per user server-side.
 */
export async function promoteVaultPageToMonitored(
  pageId: string,
  userId: string,
  isPro: boolean = false,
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

  const trackedDomain = page.domain.trackedBy?.[0];
  if (!trackedDomain) {
    throw new Error("You must track this competitor to monitor its surfaces");
  }

  // Check surface quota for this user on this domain
  const currentActiveCount = await prisma.trackedPage.count({
    where: {
      userId,
      domainId: page.domainId,
    },
  });

  if (currentActiveCount >= MAX_SURFACES_PER_COMPETITOR) {
    throw new Error(
      `Surface quota reached (${currentActiveCount}/${MAX_SURFACES_PER_COMPETITOR}). You cannot monitor more than ${MAX_SURFACES_PER_COMPETITOR} active surfaces for this competitor. Demote an existing surface to monitor this one.`,
    );
  }

  // Create or attach TrackedPage junction record
  await prisma.trackedPage.upsert({
    where: {
      userId_pageId: {
        userId,
        pageId,
      },
    },
    update: {
      domainId: page.domainId,
      trackedDomainId: trackedDomain.id,
    },
    create: {
      userId,
      domainId: page.domainId,
      pageId,
      trackedDomainId: trackedDomain.id,
    },
  });

  // Ensure page is set to active (isDiscovered: false)
  const targetFrequency = getActiveSurfaceCrawlFrequency(page.pageType, isPro);
  const updatedPage = await prisma.page.update({
    where: { id: pageId },
    data: {
      isDiscovered: false,
      crawlFrequency: targetFrequency,
      lastCrawlStatus: "idle",
    },
  });

  // Trigger worker crawl immediately for initial snapshot capture
  const crawlRes = await triggerWorkerCrawl({
    domainId: page.domain.id,
    canonicalDomain: page.domain.canonicalDomain,
    domainName: page.domain.name,
    pageId: updatedPage.id,
    url: updatedPage.url,
    pageType: updatedPage.pageType,
  }).catch((err) => ({ success: false, error: String(err) }));

  if (!crawlRes.success) {
    console.warn(
      `[Immediate Crawl Dispatch Notice] Crawl for ${updatedPage.url} deferred to next cron run: ${crawlRes.error}`,
    );
  }

  return {
    success: true,
    page: updatedPage,
    activeCount: currentActiveCount + 1,
    message: `Now monitoring ${updatedPage.url}`,
  };
}

/**
 * Demotes an active monitored surface
 * Deletes user's TrackedPage junction record.
 * Only marks page as isDiscovered: true if zero users remain monitoring it.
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

  // Delete user's TrackedPage junction record
  await prisma.trackedPage.deleteMany({
    where: {
      userId,
      pageId,
    },
  });

  // Check remaining active user trackers for this page
  const remainingTrackers = await prisma.trackedPage.count({
    where: { pageId },
  });

  let updatedPage: any = page;
  if (remainingTrackers === 0) {
    updatedPage = await prisma.page.update({
      where: { id: pageId },
      data: {
        isDiscovered: true,
        crawlFrequency: CRAWL_FREQUENCY.DAILY,
        lastCrawlStatus: "idle",
      },
    });
  }

  return {
    success: true,
    page: updatedPage,
    message: `Stopped monitoring ${updatedPage.url}. Historical snapshots remain safely stored.`,
  };
}

/**
 * Retrieves tracked domains with only actively monitored surfaces for this specific user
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
          _count: {
            select: {
              changes: true,
            },
          },
        },
      },
      trackedPages: {
        include: {
          page: {
            select: {
              id: true,
              url: true,
              pageType: true,
              crawlFrequency: true,
              lastCrawlStatus: true,
              lastCrawledAt: true,
            },
          },
        },
      },
    },
    orderBy: { addedAt: "desc" },
  });

  return tracked.map((t) => ({
    ...t,
    domain: {
      ...t.domain,
      pages: t.trackedPages.map((tp) => tp.page),
    },
  }));
}

/**
 * Retrieves detail view for a competitor, returning active monitored surfaces
 * for this specific user with snapshots, plus other catalog pages.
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

  const userTrackedPages = await prisma.trackedPage.findMany({
    where: { userId, domainId },
    include: {
      page: {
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
      },
    },
  });

  const activePages = userTrackedPages.map((tp) => tp.page);
  const activePageIds = new Set(activePages.map((p) => p.id));

  const [domain, catalogPages, catalogCount] = await Promise.all([
    prisma.domain.findUnique({
      where: { id: domainId },
    }),
    prisma.page.findMany({
      where: {
        domainId,
        id: { notIn: Array.from(activePageIds) },
      },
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
        id: { notIn: Array.from(activePageIds) },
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
