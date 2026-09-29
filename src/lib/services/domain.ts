import { prisma } from "@/lib/prisma";
import {
  canonicalizeDomain,
  formatDomainName,
  getStandardPageUrl,
  normalizePageUrl,
  validateCandidateUrl,
} from "@/lib/utils/canonicalize";
import {
  MAX_COMPETITORS_PER_ACCOUNT,
  MAX_SURFACES_PER_COMPETITOR,
  CRAWL_FREQUENCY,
  HUB_PAGE_TYPES,
  getActiveSurfaceCrawlFrequency,
} from "@/lib/constants/quotas";
import { triggerWorkerCrawl } from "@/lib/services/pages";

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
  crawlDelayOffsetIndex?: number;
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
  initialCrawlDispatched: boolean;
  message: string;
  crawlsAttempted?: number;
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
  crawlDelayOffsetIndex = 0,
}: EnrollDomainParams): Promise<EnrollResult> {
  const validation = validateCandidateUrl(rawDomain);
  if (!validation.isValid) {
    throw new Error(
      validation.error ||
        "Please enter a valid company domain name (e.g. stripe.com or notion.so)",
    );
  }

  const canonical = canonicalizeDomain(rawDomain);
  if (!canonical || !canonical.includes(".")) {
    throw new Error(
      "Please enter a valid company domain name (e.g. stripe.com or notion.so)",
    );
  }

  // Look up user subscription plan to determine Pro scan frequencies
  const userRecord = await prisma.user.findUnique({
    where: { id: userId },
    select: { plan: true, subscriptionStatus: true },
  });
  const isUserPro =
    userRecord?.plan === "pro" &&
    (userRecord?.subscriptionStatus === "active" ||
      userRecord?.subscriptionStatus === "trialing");

  // 1. Determine user's active monitoring pages vs. full Vault sitemap catalog
  const rawActivePages: PageSelection[] =
    selectedPages && selectedPages.length > 0
      ? selectedPages
      : pages && pages.length > 0
        ? pages
        : (pageTypes && pageTypes.length > 0
            ? pageTypes
            : ["pricing", "changelog_hub", "homepage"]
          ).map((type) => ({
            url: getStandardPageUrl(
              canonical,
              type === "changelog_hub" ? "changelog" : type,
            ),
            pageType: type,
          }));

  // Normalize and filter active pages
  const normalizedActivePages: PageSelection[] = [];
  const seenActiveUrls = new Set<string>();

  for (const item of rawActivePages) {
    const val = validateCandidateUrl(item.url);
    if (val.isValid) {
      const normUrl = normalizePageUrl(item.url, canonical);
      if (!seenActiveUrls.has(normUrl)) {
        seenActiveUrls.add(normUrl);
        normalizedActivePages.push({
          url: normUrl,
          pageType: item.pageType,
        });
      }
    }
  }

  // Enforce surface quota at add time (cap active surfaces at MAX_SURFACES_PER_COMPETITOR)
  const userActivePages = normalizedActivePages.slice(
    0,
    MAX_SURFACES_PER_COMPETITOR,
  );

  // Combine user selections with all discovered sitemap pages into full Vault catalog
  const catalogMap = new Map<string, PageSelection>();

  // Add all discovered sitemap pages first (Radar Vault complete directory)
  if (allDiscoveredPages && allDiscoveredPages.length > 0) {
    for (const p of allDiscoveredPages) {
      const val = validateCandidateUrl(p.url);
      if (val.isValid) {
        const normUrl = normalizePageUrl(p.url, canonical);
        catalogMap.set(normUrl, {
          url: normUrl,
          pageType: p.pageType,
        });
      }
    }
  }

  // Add/override with user active selections
  for (const p of userActivePages) {
    catalogMap.set(p.url, p);
  }

  const fullVaultPages = Array.from(catalogMap.values());
  const activeUrlsSet = new Set(userActivePages.map((p) => p.url));
  const userActivePageTypes = Array.from(
    new Set(userActivePages.map((p) => p.pageType)),
  );

  // 2. Quota Enforcement: Check account competitor limits
  const activeTrackedCount = await prisma.trackedDomain.count({
    where: { userId, removedAt: null },
  });

  if (activeTrackedCount >= MAX_COMPETITORS_PER_ACCOUNT) {
    throw new Error(
      `Competitor limit reached (${activeTrackedCount}/${MAX_COMPETITORS_PER_ACCOUNT}). You cannot track more than ${MAX_COMPETITORS_PER_ACCOUNT} competitors on your plan.`,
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
  let crawlsAttempted = 0;
  let crawlsSucceeded = 0;

  if (domain) {
    // Update sitemapUrl if provided and not yet stored
    if (sitemapUrl && !domain.sitemapUrl) {
      await prisma.domain.update({
        where: { id: domain.id },
        data: { sitemapUrl },
      });
    }

    // Attach user via TrackedDomain with their specific page focus
    let trackedDomainRecord = await prisma.trackedDomain.findUnique({
      where: {
        userId_domainId: {
          userId,
          domainId: domain.id,
        },
      },
    });

    if (trackedDomainRecord) {
      if (trackedDomainRecord.removedAt) {
        // Enforce quota before restoring soft-deleted tracking
        if (activeTrackedCount >= MAX_COMPETITORS_PER_ACCOUNT) {
          throw new Error(
            `Competitor limit reached (${activeTrackedCount}/${MAX_COMPETITORS_PER_ACCOUNT}). Cannot restore competitor.`,
          );
        }
        // Restore soft-deleted tracking
        trackedDomainRecord = await prisma.trackedDomain.update({
          where: { id: trackedDomainRecord.id },
          data: {
            removedAt: null,
            trackedPageTypes: userActivePageTypes,
          },
        });
      }
    } else {
      trackedDomainRecord = await prisma.trackedDomain.create({
        data: {
          userId,
          domainId: domain.id,
          trackedPageTypes: userActivePageTypes,
        },
      });
    }

    // Unpause domain if it was previously paused by all users untracking it
    if (domain.crawlStatus === "paused" || domain.crawlStatus === "failed") {
      await prisma.domain.update({
        where: { id: domain.id },
        data: { crawlStatus: "active", lastError: null },
      });
    }

    // Check for existing pages with snapshot history (Vault backfill!)
    const existingUrls = new Set(domain.pages.map((p) => p.url));
    backfilledPagesCount = domain.pages.filter(
      (p) => activeUrlsSet.has(p.url) && p.snapshots.length > 0,
    ).length;

    const currentTrackedDomainId = trackedDomainRecord?.id || "";

    // Create all missing catalog pages in the Vault
    for (const pageItem of fullVaultPages) {
      if (!existingUrls.has(pageItem.url)) {
        const isActive = activeUrlsSet.has(pageItem.url);
        const createdPage = await prisma.page.create({
          data: {
            domainId: domain.id,
            url: pageItem.url,
            pageType: pageItem.pageType,
            crawlFrequency: isActive
              ? getActiveSurfaceCrawlFrequency(pageItem.pageType, isUserPro)
              : CRAWL_FREQUENCY.DAILY,
            isDiscovered: !isActive,
          },
        });

        // Immediately crawl user active pages and track for user
        if (isActive) {
          await prisma.trackedPage.upsert({
            where: {
              userId_pageId: {
                userId,
                pageId: createdPage.id,
              },
            },
            update: {
              domainId: domain.id,
              trackedDomainId: currentTrackedDomainId,
            },
            create: {
              userId,
              domainId: domain.id,
              pageId: createdPage.id,
              trackedDomainId: currentTrackedDomainId,
            },
          });

          crawlsAttempted++;
          const res = await triggerWorkerCrawl({
            domainId: domain.id,
            canonicalDomain: canonical,
            domainName,
            pageId: createdPage.id,
            url: pageItem.url,
            pageType: pageItem.pageType,
            delaySeconds: (crawlDelayOffsetIndex + crawlsAttempted - 1) * 25,
          }).catch((err) => ({ success: false, error: String(err) }));
          if (res?.success === true) {
            crawlsSucceeded++;
          } else {
            console.warn(
              `[Crawler Dispatch Warning] Deferred crawl for ${pageItem.url}: ${res?.error}`,
            );
          }
        }
      }
    }

    // For existing pages that are active surfaces, register TrackedPage and trigger immediate re-crawl
    for (const page of domain.pages) {
      if (activeUrlsSet.has(page.url)) {
        await prisma.trackedPage.upsert({
          where: {
            userId_pageId: {
              userId,
              pageId: page.id,
            },
          },
          update: {
            domainId: domain.id,
            trackedDomainId: currentTrackedDomainId,
          },
          create: {
            userId,
            domainId: domain.id,
            pageId: page.id,
            trackedDomainId: currentTrackedDomainId,
          },
        });

        if (page.isDiscovered) {
          // Promote catalog page to active monitored surface
          await prisma.page.update({
            where: { id: page.id },
            data: {
              isDiscovered: false,
              crawlFrequency: getActiveSurfaceCrawlFrequency(
                page.pageType,
                isUserPro,
              ),
              lastCrawlStatus: "idle",
            },
          });
          crawlsAttempted++;
          const res = await triggerWorkerCrawl({
            domainId: domain.id,
            canonicalDomain: canonical,
            domainName,
            pageId: page.id,
            url: page.url,
            pageType: page.pageType,
            previousHash: page.snapshots?.[0]?.sha256Hash,
            delaySeconds: (crawlDelayOffsetIndex + crawlsAttempted - 1) * 25,
          }).catch((err) => ({ success: false, error: String(err) }));
          if (res?.success === true) {
            crawlsSucceeded++;
          }
        } else {
          // Already active — reset lastCrawlStatus to "idle" and upgrade frequency if user is Pro
          await prisma.page.update({
            where: { id: page.id },
            data: {
              lastCrawlStatus: "idle",
              ...(isUserPro
                ? {
                    crawlFrequency: getActiveSurfaceCrawlFrequency(
                      page.pageType,
                      true,
                    ),
                  }
                : {}),
            },
          });
          crawlsAttempted++;
          const res = await triggerWorkerCrawl({
            domainId: domain.id,
            canonicalDomain: canonical,
            domainName,
            pageId: page.id,
            url: page.url,
            pageType: page.pageType,
            previousHash: page.snapshots?.[0]?.sha256Hash,
            delaySeconds: (crawlDelayOffsetIndex + crawlsAttempted - 1) * 25,
          }).catch((err) => ({ success: false, error: String(err) }));
          if (res?.success === true) {
            crawlsSucceeded++;
          }
        }
      }
    }
    if (crawlsAttempted > 0 && crawlsSucceeded === 0) {
      await prisma.domain.update({
        where: { id: domain.id },
        data: {
          lastError:
            "Initial crawl dispatch deferred. Scheduled for next hourly run.",
        },
      });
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
              crawlFrequency: isActive
                ? getActiveSurfaceCrawlFrequency(item.pageType, isUserPro)
                : CRAWL_FREQUENCY.DAILY,
              isDiscovered: !isActive,
            };
          }),
        },
      },
      include: {
        trackedBy: {
          where: { userId },
        },
        pages: {
          include: {
            snapshots: true,
          },
        },
      },
    });

    let newTrackedDomain = (domain as any).trackedBy?.[0];
    if (!newTrackedDomain) {
      newTrackedDomain = await prisma.trackedDomain.findUnique({
        where: {
          userId_domainId: {
            userId,
            domainId: domain.id,
          },
        },
      });
    }
    if (newTrackedDomain) {
      for (const page of domain.pages) {
        if (activeUrlsSet.has(page.url)) {
          await prisma.trackedPage.create({
            data: {
              userId,
              domainId: domain.id,
              pageId: page.id,
              trackedDomainId: newTrackedDomain.id,
            },
          });
        }
      }
    }

    // Immediately trigger initial crawl for the user's active pages
    for (const page of domain.pages) {
      if (activeUrlsSet.has(page.url)) {
        crawlsAttempted++;
        const res = await triggerWorkerCrawl({
          domainId: domain.id,
          canonicalDomain: canonical,
          domainName,
          pageId: page.id,
          url: page.url,
          pageType: page.pageType,
          delaySeconds: (crawlDelayOffsetIndex + crawlsAttempted - 1) * 25,
        }).catch((err) => ({ success: false, error: String(err) }));
        if (res?.success === true) {
          crawlsSucceeded++;
        }
      }
    }

    if (crawlsAttempted > 0 && crawlsSucceeded === 0) {
      await prisma.domain.update({
        where: { id: domain.id },
        data: {
          lastError:
            "Initial crawl dispatch deferred. Scheduled for next hourly run.",
        },
      });
    }
  }

  // Ensure active monitored pages have tiered crawl frequencies (60m hubs, 360m secondary) if domain is tracked by Pro user
  const activeProTrackersCount = await prisma.trackedDomain.count({
    where: {
      domainId: domain.id,
      removedAt: null,
      user: {
        plan: "pro",
        subscriptionStatus: { in: ["active", "trialing"] },
      },
    },
  });
  const isDomainPro = isUserPro || activeProTrackersCount > 0;

  if (isDomainPro) {
    await prisma.page.updateMany({
      where: {
        domainId: domain.id,
        isDiscovered: false,
        pageType: { in: Array.from(HUB_PAGE_TYPES) },
      },
      data: { crawlFrequency: CRAWL_FREQUENCY.HOURLY },
    });
    await prisma.page.updateMany({
      where: {
        domainId: domain.id,
        isDiscovered: false,
        pageType: { notIn: Array.from(HUB_PAGE_TYPES) },
      },
      data: { crawlFrequency: CRAWL_FREQUENCY.SIX_HOURLY },
    });
  } else {
    await prisma.page.updateMany({
      where: {
        domainId: domain.id,
        isDiscovered: false,
      },
      data: { crawlFrequency: CRAWL_FREQUENCY.DAILY },
    });
  }

  const initialCrawlDispatched = crawlsAttempted === 0 || crawlsSucceeded > 0;

  return {
    success: true,
    domain: {
      id: domain.id,
      canonicalDomain: domain.canonicalDomain,
      name: domain.name,
      crawlStatus: domain.crawlStatus,
    },
    backfilledPagesCount,
    initialCrawlDispatched,
    crawlsAttempted,
    message: isNewDomain
      ? initialCrawlDispatched
        ? `Started initial crawl for ${domainName}. Intelligence will populate shortly.`
        : `Enrolled ${domainName}. Initial crawl queued for next scheduled hourly run.`
      : backfilledPagesCount > 0
        ? `Attached to ${domainName}. Instant backfill unlocked ${backfilledPagesCount} historical page snapshots!`
        : initialCrawlDispatched
          ? `Attached to ${domainName}. Started fresh crawl of active surfaces.`
          : `Attached to ${domainName}. Initial crawl queued for next scheduled hourly run.`,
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
  const activeTrackedCount = await prisma.trackedDomain.count({
    where: { userId, removedAt: null },
  });

  if (activeTrackedCount + items.length > MAX_COMPETITORS_PER_ACCOUNT) {
    throw new Error(
      `Competitor limit would be exceeded. You currently track ${activeTrackedCount}/${MAX_COMPETITORS_PER_ACCOUNT} competitors and cannot add ${items.length} more.`,
    );
  }

  const results: EnrollResult[] = [];
  let totalBackfilled = 0;
  let cumulativeCrawls = 0;

  for (const item of items) {
    const res = await enrollDomainForUser({
      userId,
      ...item,
      crawlDelayOffsetIndex: cumulativeCrawls,
    });
    results.push(res);
    cumulativeCrawls += res.crawlsAttempted ?? 0;
    totalBackfilled += res.backfilledPagesCount;
  }

  const domainNames = results.map((r) => r.domain.name).join(" and ");
  const allDispatched = results.every((r) => r.initialCrawlDispatched);

  return {
    success: true,
    results,
    totalEnrolled: results.length,
    totalBackfilledPages: totalBackfilled,
    message:
      totalBackfilled > 0
        ? `Successfully activated ${domainNames} on your radar with ${totalBackfilled} historical screenshots backfilled!`
        : allDispatched
          ? `Successfully activated ${domainNames} on your radar. Autonomous crawling initiated!`
          : `Successfully activated ${domainNames} on your radar. Initial crawl queued for next scheduled hourly run.`,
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

  // Delete this user's TrackedPage records for this domain
  await prisma.trackedPage.deleteMany({
    where: {
      userId,
      domainId,
    },
  });

  // Check if each active surface still has remaining active user trackers
  const activePages = await prisma.page.findMany({
    where: { domainId, isDiscovered: false },
    select: { id: true },
  });

  for (const page of activePages) {
    const remainingCount = await prisma.trackedPage.count({
      where: { pageId: page.id },
    });
    if (remainingCount === 0) {
      await prisma.page.update({
        where: { id: page.id },
        data: {
          isDiscovered: true,
          crawlFrequency: CRAWL_FREQUENCY.DAILY,
        },
      });
    }
  }

  // Check if any active users still track this domain
  const activeTrackers = await prisma.trackedDomain.count({
    where: { domainId, removedAt: null },
  });

  if (activeTrackers === 0) {
    // Freeze crawling schedule, but preserve all historical snapshots in Vault
    await prisma.domain.update({
      where: { id: domainId },
      data: { crawlStatus: "paused" },
    });
  } else {
    // Maintain tiered crawl frequencies if remaining trackers include Pro users
    const remainingProTrackers = await prisma.trackedDomain.count({
      where: {
        domainId,
        removedAt: null,
        user: {
          plan: "pro",
          subscriptionStatus: { in: ["active", "trialing"] },
        },
      },
    });

    if (remainingProTrackers > 0) {
      await prisma.page.updateMany({
        where: {
          domainId,
          isDiscovered: false,
          pageType: { in: Array.from(HUB_PAGE_TYPES) },
        },
        data: { crawlFrequency: CRAWL_FREQUENCY.HOURLY },
      });
      await prisma.page.updateMany({
        where: {
          domainId,
          isDiscovered: false,
          pageType: { notIn: Array.from(HUB_PAGE_TYPES) },
        },
        data: { crawlFrequency: CRAWL_FREQUENCY.SIX_HOURLY },
      });
    } else {
      await prisma.page.updateMany({
        where: {
          domainId,
          isDiscovered: false,
        },
        data: { crawlFrequency: CRAWL_FREQUENCY.DAILY },
      });
    }
  }

  return { success: true };
}
