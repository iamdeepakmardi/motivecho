import { prisma } from "@/lib/prisma";
import {
  canonicalizeDomain,
  formatDomainName,
  extractDomainAndPath,
  normalizePageUrl,
  validateCandidateUrl,
  validateSitemapUrl,
  isPrivateOrInternalHost,
} from "@/lib/utils/canonicalize";
import { sendHighImpactAlertEmail } from "@/lib/services/email";
import { dispatchWebhookAlert } from "@/lib/services/webhooks";

export interface DiscoveredPage {
  url: string;
  path: string;
  pageType: string;
  label: string;
  priority: number;
  isRecommended: boolean;
  latestScreenshotUrl?: string | null;
  lastCrawledAt?: Date | string | null;
}

export interface DiscoveryResult {
  canonicalDomain: string;
  domainName: string;
  sitemapUrl: string | null;
  isInDb: boolean;
  hasScreenshots: boolean;
  pages: DiscoveredPage[];
  allDiscoveredPages?: DiscoveredPage[];
}

/**
 * High-value path patterns prioritized for competitive intelligence
 */
/**
 * High-value path patterns prioritized for competitive intelligence
 */
const HIGH_VALUE_PATTERNS = [
  /pricing/i,
  /plans/i,
  /rates/i,
  /changelog/i,
  /whats-new/i,
  /releases/i,
  /updates/i,
  /features/i,
  /product/i,
  /solutions/i,
  /platform/i,
  /enterprise/i,
  /security/i,
  /trust/i,
  /compliance/i,
  /terms/i,
  /privacy/i,
  /compare/i,
  /versus/i,
  /alternatives/i,
];

/**
 * Extracts <loc> tags from XML sitemap or sitemap index
 */
export function extractUrlsFromXml(xmlText: string): string[] {
  const urls: string[] = [];
  const locRegex = /<loc>\s*(https?:\/\/[^<\s]+)\s*<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = locRegex.exec(xmlText)) !== null) {
    if (match[1]) {
      urls.push(match[1].trim());
    }
  }
  return urls;
}

/**
 * Filters out static assets, CMS pagination, internal utility routes, and technical documentation
 */
export function isUsefulRoute(pathname: string): boolean {
  const p = pathname.toLowerCase();
  if (p === "/" || p === "") return true;

  // Filter out static asset extensions
  if (
    /\.(png|jpg|jpeg|svg|gif|webp|ico|pdf|zip|xml|json|txt|css|js|woff|woff2|ttf|eot)$/i.test(
      p,
    )
  ) {
    return false;
  }

  // Filter out WordPress/CMS assets and pagination
  if (
    p.includes("/wp-content/") ||
    p.includes("/wp-includes/") ||
    p.includes("/cdn-cgi/") ||
    p.includes("/tag/") ||
    p.includes("/author/") ||
    p.includes("/category/") ||
    p.includes("/page/") ||
    p.includes("/feed") ||
    p.includes("/rss")
  ) {
    return false;
  }

  // Filter out technical documentation, API references, swagger, and developer portals
  if (
    p.startsWith("/docs") ||
    p.includes("/docs/") ||
    p.startsWith("/documentation") ||
    p.includes("/documentation/") ||
    p.startsWith("/api-reference") ||
    p.includes("/api-reference/") ||
    p.startsWith("/developers") ||
    p.includes("/developers/") ||
    p.startsWith("/apidocs") ||
    p.includes("/apidocs/") ||
    p.startsWith("/swagger") ||
    p.includes("/swagger/") ||
    p.startsWith("/redoc") ||
    p.includes("/redoc/") ||
    p.startsWith("/sdk") ||
    p.includes("/sdk/")
  ) {
    return false;
  }

  // Filter out user authentication endpoints
  if (
    p.includes("/login") ||
    p.includes("/signin") ||
    p.includes("/signup") ||
    p.includes("/register") ||
    p.includes("/auth/") ||
    p.includes("/reset-password") ||
    p.includes("/forgot-password") ||
    p.includes("/logout")
  ) {
    return false;
  }

  return true;
}

/**
 * Infers category, label, priority score, and default recommendation for a given URL path.
 * Note: Documentation pages are completely filtered out in isUsefulRoute.
 */
export function inferPageCategory(pathname: string): {
  pageType: string;
  label: string;
  priority: number;
  isRecommended: boolean;
} {
  const p = pathname.toLowerCase().replace(/\/$/, "") || "/";

  if (p === "/") {
    return {
      pageType: "homepage",
      label: "Homepage & Core Messaging",
      priority: 90,
      isRecommended: true,
    };
  }

  // 1. Inspect leaf paths (/changelog/*, /releases/*, /whats-new/*, /updates/*, /blog/*, /posts/*) first
  // and mark isRecommended: false to eliminate false-positive recommendations (e.g. /changelog/lower-pricing-for-log-drains)
  if (/(?:^|\/)(?:changelog|releases|whats-new|updates)\/.+/i.test(p)) {
    return {
      pageType: "changelog_leaf",
      label: "Changelog Entry",
      priority: 35,
      isRecommended: false,
    };
  }

  if (/(?:^|\/)(?:blog|posts|news|articles)\/.+/i.test(p)) {
    return {
      pageType: "content",
      label: "Web Surface",
      priority: 30,
      isRecommended: false,
    };
  }

  // 2. Exact changelog hubs vs individual leaf entries
  const isChangelogHub =
    p === "/changelog" ||
    p === "/releases" ||
    p === "/whats-new" ||
    p === "/updates";

  if (isChangelogHub) {
    return {
      pageType: "changelog_hub",
      label: "Product Changelog",
      priority: 95,
      isRecommended: true,
    };
  }

  // 3. Tightened pricing regex
  if (/(?:^|\/)(pricing|plans|rates)(?:[\/-]enterprise)?(?:\/|$)/i.test(p)) {
    return {
      pageType: "pricing",
      label: "Pricing & Plans",
      priority: 98,
      isRecommended: true,
    };
  }

  if (/changelog|releases|whats-new|updates/i.test(p)) {
    return {
      pageType: "changelog_leaf",
      label: "Changelog Entry",
      priority: 35,
      isRecommended: false,
    };
  }

  if (/compare|versus|alternatives/i.test(p)) {
    return {
      pageType: "compare",
      label: "Competitor Comparison",
      priority: 75,
      isRecommended: false,
    };
  }

  if (/security|trust|compliance|privacy|terms/i.test(p)) {
    return {
      pageType: "security",
      label: "Security & Trust",
      priority: 85,
      isRecommended: false,
    };
  }

  if (/features|product|solutions|platform|enterprise/i.test(p)) {
    return {
      pageType: "features",
      label: "Products & Features",
      priority: 82,
      isRecommended: false,
    };
  }

  return {
    pageType: "content",
    label: "Web Surface",
    priority: 30,
    isRecommended: false,
  };
}

/**
 * Discovers sitemap URLs declared in robots.txt
 */
async function getSitemapsFromRobotsTxt(domain: string): Promise<string[]> {
  try {
    const res = await fetch(`https://${domain}/robots.txt`, {
      headers: { "User-Agent": "MotivechoBot/1.0 (+https://motivecho.com)" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const text = await res.text();
    const sitemaps: string[] = [];
    const lines = text.split("\n");
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.toLowerCase().startsWith("sitemap:")) {
        const sitemapUrl = trimmed.slice(8).trim();
        if (sitemapUrl.startsWith("http")) {
          sitemaps.push(sitemapUrl);
        }
      }
    }
    return sitemaps;
  } catch {
    return [];
  }
}

/**
 * Fallback: extracts same-domain href links from raw HTML
 */
function extractLinksFromHtml(html: string, cleanDomain: string): string[] {
  const links: string[] = [];
  const hrefRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>/gi;
  let match: RegExpExecArray | null;

  while ((match = hrefRegex.exec(html)) !== null) {
    const rawHref = match[1]?.trim();
    if (!rawHref) continue;

    try {
      const resolved = new URL(rawHref, `https://${cleanDomain}`);
      const host = resolved.hostname.toLowerCase().replace(/^www\./, "");
      if (host === cleanDomain || host.endsWith(`.${cleanDomain}`)) {
        links.push(resolved.toString());
      }
    } catch {
      // ignore invalid URLs
    }
  }

  return links;
}

/**
 * Discovers sitemap and prioritizes routes for a competitor website
 */
export async function discoverSitemapAndPages(
  rawInput: string,
  maxPages: number = 50,
): Promise<DiscoveryResult> {
  const isXmlInput = rawInput.trim().toLowerCase().endsWith(".xml");
  const validation = isXmlInput
    ? validateSitemapUrl(rawInput)
    : validateCandidateUrl(rawInput);
  if (!validation.isValid) {
    throw new Error(
      validation.error ||
        "Please enter a valid website URL or company domain (e.g. stripe.com or notion.so)",
    );
  }

  const {
    canonicalDomain,
    pathname: specifiedPath,
    fullUrl: specifiedUrl,
  } = extractDomainAndPath(rawInput);

  if (!canonicalDomain || !canonicalDomain.includes(".")) {
    throw new Error(
      "Please enter a valid website URL or company domain (e.g. stripe.com or notion.so)",
    );
  }

  const domainName = formatDomainName(canonicalDomain);
  const discoveredMap = new Map<string, DiscoveredPage>();

  // If user entered a specific deep URL (not root homepage), preserve and prioritize it
  if (specifiedPath !== "/") {
    const specCat = inferPageCategory(specifiedPath);
    const customType =
      specCat.pageType === "content" ? "custom" : specCat.pageType;
    discoveredMap.set(specifiedPath, {
      url: specifiedUrl,
      path: specifiedPath,
      pageType: customType,
      label: specCat.label === "Web Surface" ? "Custom Surface" : specCat.label,
      priority: Math.max(specCat.priority, 92),
      isRecommended: true,
      latestScreenshotUrl: null,
      lastCrawledAt: null,
    });
  }

  // Check if domain is already indexed in our database (Radar Vault)
  let existingDomain: any = null;
  try {
    existingDomain = await prisma.domain.findUnique({
      where: { canonicalDomain },
      include: {
        pages: {
          include: {
            snapshots: {
              take: 1,
              orderBy: { createdAt: "desc" },
              select: {
                screenshotUrl: true,
                createdAt: true,
              },
            },
          },
        },
      },
    });
  } catch {
    // DB might be unavailable or in isolated test context; continue with live discovery
  }

  // Pre-seed discoveredMap with existing pages and snapshots if found in DB
  if (existingDomain && existingDomain.pages?.length > 0) {
    for (const page of existingDomain.pages) {
      try {
        const parsed = new URL(page.url);
        const path = parsed.pathname.replace(/\/$/, "") || "/";
        const cat = inferPageCategory(path);
        const latestScreenshot = page.snapshots?.[0];
        discoveredMap.set(path, {
          url: page.url,
          path,
          pageType: page.pageType || cat.pageType,
          label: cat.label,
          priority: cat.priority,
          isRecommended: cat.isRecommended,
          latestScreenshotUrl: latestScreenshot?.screenshotUrl || null,
          lastCrawledAt:
            latestScreenshot?.createdAt || page.lastCrawledAt || null,
        });
      } catch {
        // ignore malformed URLs
      }
    }
  }

  // Always ensure homepage is present
  if (!discoveredMap.has("/")) {
    discoveredMap.set("/", {
      url: `https://${canonicalDomain}`,
      path: "/",
      pageType: "homepage",
      label: "Homepage & Core Messaging",
      priority: 85,
      isRecommended: true,
      latestScreenshotUrl: null,
      lastCrawledAt: null,
    });
  }

  // 1. Gather sitemap candidate URLs
  const candidateUrls = new Set<string>();
  if (existingDomain?.sitemapUrl) {
    candidateUrls.add(existingDomain.sitemapUrl);
  }

  // Robots.txt discovery
  const robotsSitemaps = await getSitemapsFromRobotsTxt(canonicalDomain);
  robotsSitemaps.forEach((s) => candidateUrls.add(s));

  // Standard sitemap paths
  candidateUrls.add(`https://${canonicalDomain}/sitemap.xml`);
  candidateUrls.add(`https://${canonicalDomain}/site.xml`);
  candidateUrls.add(`https://${canonicalDomain}/sitemap_index.xml`);
  candidateUrls.add(`https://${canonicalDomain}/pages-sitemap.xml`);
  candidateUrls.add(`https://${canonicalDomain}/sitemap/sitemap.xml`);
  candidateUrls.add(`https://${canonicalDomain}/sitemap/site.xml`);

  let resolvedSitemapUrl: string | null = null;

  // 2. Fetch & parse candidate sitemaps
  for (const sitemapUrl of Array.from(candidateUrls)) {
    try {
      const res = await fetch(sitemapUrl, {
        headers: {
          "User-Agent": "MotivechoBot/1.0 (+https://motivecho.com)",
          Accept:
            "text/xml,application/xml,application/xhtml+xml,text/html;q=0.9",
        },
        signal: AbortSignal.timeout(6000),
      });

      if (!res.ok) continue;

      const xmlText = await res.text();
      const rawUrls = extractUrlsFromXml(xmlText);

      if (rawUrls.length > 0) {
        resolvedSitemapUrl = sitemapUrl;
      }

      // Check for nested sub-sitemaps (e.g. sitemap index)
      const subSitemaps = rawUrls.filter(
        (u) => u.endsWith(".xml") && u !== sitemapUrl,
      );
      const pageUrls = rawUrls.filter((u) => !u.endsWith(".xml"));

      // Process direct page URLs
      for (const pUrl of pageUrls) {
        try {
          const parsed = new URL(pUrl);
          const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
          if (
            host === canonicalDomain ||
            host.endsWith(`.${canonicalDomain}`)
          ) {
            const path = parsed.pathname.replace(/\/$/, "") || "/";
            if (isUsefulRoute(path) && !discoveredMap.has(path)) {
              const cat = inferPageCategory(path);
              discoveredMap.set(path, {
                url: `${parsed.protocol}//${parsed.hostname}${path}`,
                path,
                pageType: cat.pageType,
                label: cat.label,
                priority: cat.priority,
                isRecommended: cat.isRecommended,
              });
            }
          }
        } catch {
          // ignore malformed URLs
        }
      }

      // Follow up to 2 sub-sitemaps (prioritizing pages/main sitemaps, excluding docs/blog)
      const targetSubSitemaps = subSitemaps
        .filter(
          (s) => !/post|blog|image|tag|category|docs|api|developer/i.test(s),
        )
        .slice(0, 2);

      for (const subUrl of targetSubSitemaps) {
        try {
          const subRes = await fetch(subUrl, {
            headers: {
              "User-Agent": "MotivechoBot/1.0 (+https://motivecho.com)",
            },
            signal: AbortSignal.timeout(5000),
          });
          if (subRes.ok) {
            const subXml = await subRes.text();
            const subPageUrls = extractUrlsFromXml(subXml);
            for (const spUrl of subPageUrls) {
              const parsed = new URL(spUrl);
              const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
              if (
                host === canonicalDomain ||
                host.endsWith(`.${canonicalDomain}`)
              ) {
                const path = parsed.pathname.replace(/\/$/, "") || "/";
                if (isUsefulRoute(path) && !discoveredMap.has(path)) {
                  const cat = inferPageCategory(path);
                  discoveredMap.set(path, {
                    url: `${parsed.protocol}//${parsed.hostname}${path}`,
                    path,
                    pageType: cat.pageType,
                    label: cat.label,
                    priority: cat.priority,
                    isRecommended: cat.isRecommended,
                  });
                }
              }
            }
          }
        } catch {
          // ignore sub-sitemap failure
        }
      }

      if (discoveredMap.size >= maxPages) break;
    } catch {
      // ignore fetch failure for individual sitemap candidate
    }
  }

  // 3. Fallback: if sitemap yielded fewer than 3 pages, scrape homepage navigation links
  if (discoveredMap.size < 3) {
    try {
      const homeRes = await fetch(`https://${canonicalDomain}`, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Motivecho/1.0",
        },
        signal: AbortSignal.timeout(6000),
      });

      if (homeRes.ok) {
        const html = await homeRes.text();
        const htmlLinks = extractLinksFromHtml(html, canonicalDomain);

        for (const link of htmlLinks) {
          try {
            const parsed = new URL(link);
            const path = parsed.pathname.replace(/\/$/, "") || "/";
            if (isUsefulRoute(path) && !discoveredMap.has(path)) {
              const cat = inferPageCategory(path);
              // Only add relevant high-value pages
              if (
                cat.priority >= 70 ||
                HIGH_VALUE_PATTERNS.some((re) => re.test(path))
              ) {
                discoveredMap.set(path, {
                  url: `${parsed.protocol}//${parsed.hostname}${path}`,
                  path,
                  pageType: cat.pageType,
                  label: cat.label,
                  priority: cat.priority,
                  isRecommended: cat.isRecommended,
                });
              }
            }
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // ignore homepage fallback failure
    }
  }

  // Ensure standard high-intent routes are suggested if missing
  const commonSurfaces = [
    {
      path: "/pricing",
      type: "pricing",
      label: "Pricing & Plans",
      priority: 98,
    },
    {
      path: "/changelog",
      type: "changelog_hub",
      label: "Product Changelog",
      priority: 95,
    },
  ];

  for (const surface of commonSurfaces) {
    if (!discoveredMap.has(surface.path)) {
      discoveredMap.set(surface.path, {
        url: `https://${canonicalDomain}${surface.path}`,
        path: surface.path,
        pageType: surface.type,
        label: surface.label,
        priority: surface.priority,
        isRecommended: true,
      });
    }
  }

  // If existingDomain was found, make sure all matching discovered pages also get the latest screenshot URL
  if (existingDomain && existingDomain.pages?.length > 0) {
    const screenshotByPath = new Map<
      string,
      { screenshotUrl: string; createdAt: Date }
    >();
    for (const p of existingDomain.pages) {
      try {
        const path = new URL(p.url).pathname.replace(/\/$/, "") || "/";
        if (p.snapshots?.[0]?.screenshotUrl) {
          screenshotByPath.set(path, {
            screenshotUrl: p.snapshots[0].screenshotUrl,
            createdAt: p.snapshots[0].createdAt,
          });
        }
      } catch {
        // ignore
      }
    }
    for (const [path, page] of discoveredMap.entries()) {
      if (!page.latestScreenshotUrl && screenshotByPath.has(path)) {
        const shot = screenshotByPath.get(path)!;
        page.latestScreenshotUrl = shot.screenshotUrl;
        page.lastCrawledAt = shot.createdAt;
      }
    }
  }

  // Sort all discovered pages by priority descending
  const allDiscovered = Array.from(discoveredMap.values()).sort(
    (a, b) => b.priority - a.priority,
  );
  const sortedPages = allDiscovered.slice(0, maxPages);
  const hasScreenshots = allDiscovered.some((p) =>
    Boolean(p.latestScreenshotUrl),
  );

  return {
    canonicalDomain,
    domainName: existingDomain?.name || domainName,
    sitemapUrl: resolvedSitemapUrl || existingDomain?.sitemapUrl || null,
    isInDb: Boolean(existingDomain),
    hasScreenshots,
    pages: sortedPages,
    allDiscoveredPages: allDiscovered,
  };
}

/**
 * Background worker task: Synchronizes a domain's sitemap daily to detect newly added pages.
 */
export async function syncDomainSitemap(domainId: string): Promise<{
  domainId: string;
  newPagesCount: number;
  newPages: string[];
  error?: string;
}> {
  const domain = await prisma.domain.findUnique({
    where: { id: domainId },
    include: {
      pages: {
        select: {
          id: true,
          url: true,
          pageType: true,
          isDiscovered: true,
          _count: {
            select: { snapshots: true },
          },
        },
      },
      trackedBy: {
        where: { removedAt: null },
        include: {
          user: true,
        },
      },
    },
  });

  if (!domain || domain.crawlStatus === "paused") {
    return { domainId, newPagesCount: 0, newPages: [] };
  }

  const existingUrls = new Set(domain.pages.map((p) => p.url));
  const newPagesAdded: string[] = [];

  try {
    // 1. Fetch current sitemap
    let sitemapUrl = domain.sitemapUrl;
    if (!sitemapUrl) {
      const discovery = await discoverSitemapAndPages(
        domain.canonicalDomain,
        10,
      );
      sitemapUrl = discovery.sitemapUrl;
      if (sitemapUrl) {
        await prisma.domain.update({
          where: { id: domainId },
          data: { sitemapUrl },
        });
      }
    }

    if (!sitemapUrl) {
      // No sitemap available, update timestamp and return
      await prisma.domain.update({
        where: { id: domainId },
        data: { lastSitemapSyncAt: new Date() },
      });
      return { domainId, newPagesCount: 0, newPages: [] };
    }

    // SSRF & Host Validation (Item 20)
    try {
      const parsedSitemap = new URL(sitemapUrl);
      if (isPrivateOrInternalHost(parsedSitemap.hostname)) {
        console.error(
          `[SSRF Blocked] Sitemap URL target ${parsedSitemap.hostname} is internal/private.`,
        );
        await prisma.domain.update({
          where: { id: domainId },
          data: {
            lastError: `Blocked unsafe sitemap host: ${parsedSitemap.hostname}`,
          },
        });
        return {
          domainId,
          newPagesCount: 0,
          newPages: [],
          error: "Unsafe sitemap URL",
        };
      }
      const sitemapHost = parsedSitemap.hostname
        .toLowerCase()
        .replace(/^www\./, "");
      if (
        sitemapHost !== domain.canonicalDomain &&
        !sitemapHost.endsWith(`.${domain.canonicalDomain}`)
      ) {
        console.warn(
          `[Sitemap Warning] Sitemap host ${sitemapHost} does not match canonical domain ${domain.canonicalDomain}`,
        );
      }
    } catch {
      await prisma.domain.update({
        where: { id: domainId },
        data: { lastError: "Malformed sitemap URL" },
      });
      return {
        domainId,
        newPagesCount: 0,
        newPages: [],
        error: "Malformed sitemap URL",
      };
    }

    // Politeness check: send If-Modified-Since if last sync timestamp exists
    const headers: Record<string, string> = {
      "User-Agent": "MotivechoBot/1.0 (+https://motivecho.com)",
      Accept: "text/xml,application/xml,application/xhtml+xml,text/html;q=0.9",
    };
    if (domain.lastSitemapSyncAt) {
      headers["If-Modified-Since"] = domain.lastSitemapSyncAt.toUTCString();
    }

    const res = await fetch(sitemapUrl, {
      headers,
      signal: AbortSignal.timeout(10000),
    });

    if (res.status === 304) {
      // 304 Not Modified: Sitemap unchanged, skip re-parsing
      await prisma.domain.update({
        where: { id: domainId },
        data: { lastSitemapSyncAt: new Date(), lastError: null },
      });
      return { domainId, newPagesCount: 0, newPages: [] };
    }

    // Item 6: Do NOT stamp lastSitemapSyncAt on failure; record lastError and return error
    if (!res.ok) {
      console.warn(
        `[Sitemap Sync Error] Failed to fetch sitemap for ${domain.canonicalDomain}: HTTP ${res.status}`,
      );
      await prisma.domain.update({
        where: { id: domainId },
        data: { lastError: `Sitemap returned HTTP ${res.status}` },
      });
      return {
        domainId,
        newPagesCount: 0,
        newPages: [],
        error: `Sitemap returned HTTP ${res.status}`,
      };
    }

    const xml = await res.text();
    const liveUrls = extractUrlsFromXml(xml);
    // Hard ceiling of 2,000 URLs per domain to prevent catalog explosion
    const cappedUrls = liveUrls.slice(0, 2000);

    const liveNormalizedSet = new Set<string>();
    const pagesToInsert: Array<{
      domainId: string;
      url: string;
      pageType: string;
      crawlFrequency: number;
      isDiscovered: boolean;
    }> = [];

    for (const rawUrl of cappedUrls) {
      try {
        const parsed = new URL(rawUrl);
        const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
        if (
          host === domain.canonicalDomain ||
          host.endsWith(`.${domain.canonicalDomain}`)
        ) {
          const path = parsed.pathname.replace(/\/$/, "") || "/";
          if (isUsefulRoute(path)) {
            const normalizedUrl = `${parsed.protocol}//${parsed.hostname}${path}`;
            liveNormalizedSet.add(normalizedUrl);

            // Register net-new pages in the Radar Vault Catalog (isDiscovered: true)
            if (!existingUrls.has(normalizedUrl)) {
              existingUrls.add(normalizedUrl);
              const cat = inferPageCategory(path);
              pagesToInsert.push({
                domainId: domain.id,
                url: normalizedUrl,
                pageType: cat.pageType,
                crawlFrequency: 1440,
                isDiscovered: true,
              });
              newPagesAdded.push(normalizedUrl);
            }
          }
        }
      } catch {
        // ignore malformed URLs in sitemap
      }
    }

    // Bulk store discovered catalog pages
    if (pagesToInsert.length > 0) {
      await prisma.page.createMany({
        data: pagesToInsert,
        skipDuplicates: true,
      });
    }

    // Catalog Staleness & Decay Tracking:
    // Prune dead catalog URLs (isDiscovered: true with 0 snapshots) missing from current sitemap.
    // Active monitored surfaces (isDiscovered: false) and surfaces with snapshots are permanently preserved.
    if (liveNormalizedSet.size > 0) {
      const deadPages = domain.pages.filter(
        (p) =>
          p.isDiscovered &&
          p._count.snapshots === 0 &&
          !liveNormalizedSet.has(p.url),
      );

      if (deadPages.length > 0) {
        const deadIds = deadPages.map((p) => p.id);
        await prisma.page.deleteMany({
          where: {
            id: { in: deadIds },
          },
        });
      }
    }

    // Update lastSitemapSyncAt ONLY upon confirmed retrieval and sync (Item 6)
    await prisma.domain.update({
      where: { id: domainId },
      data: { lastSitemapSyncAt: new Date() },
    });
  } catch (err) {
    console.error(
      `[Sitemap Sync Error] Failed for domain ${domain.canonicalDomain}:`,
      err,
    );
    throw err;
  }

  return {
    domainId,
    newPagesCount: newPagesAdded.length,
    newPages: newPagesAdded,
  };
}
