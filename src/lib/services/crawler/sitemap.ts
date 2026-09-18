import * as cheerio from "cheerio";
import { inferPageType, normalizeDomain } from "@/lib/utils/url-validator";

export interface DiscoveredRoute {
  url: string;
  path: string;
  pageType:
    | "homepage"
    | "pricing"
    | "features"
    | "changelog"
    | "docs"
    | "landing-page"
    | "other";
  discoveredVia: "sitemap" | "navigation" | "manual";
  priority: number;
}

/**
 * Parses XML sitemap text to extract <loc> URLs
 */
function extractUrlsFromXml(xmlText: string): string[] {
  const urls: string[] = [];
  // Regex to extract <loc> tags from both standard sitemaps and sitemap indexes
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
 * Discovers sitemap URLs declared in robots.txt
 */
async function getSitemapsFromRobotsTxt(domain: string): Promise<string[]> {
  const robotsUrl = `https://${domain}/robots.txt`;
  try {
    const res = await fetch(robotsUrl, {
      headers: {
        "User-Agent": "MotivechoBot/1.0 (+https://motivecho.com)",
      },
      signal: AbortSignal.timeout(6000),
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
 * High-value path keywords prioritized for competitive monitoring
 */
const HIGH_VALUE_PATTERNS = [
  /pricing/i,
  /plans/i,
  /features/i,
  /product/i,
  /solutions/i,
  /changelog/i,
  /whats-new/i,
  /releases/i,
  /updates/i,
  /integrations/i,
  /enterprise/i,
  /compare/i,
  /versus/i,
  /docs/i,
  /terms/i,
  /privacy/i,
  /security/i,
  /subprocessors/i,
  /compliance/i,
  /dpa/i,
];

/**
 * Filter out low-value URLs (e.g. paginated blog posts, tags, author archives, auth endpoints)
 */
function isUsefulRoute(pathname: string): boolean {
  const p = pathname.toLowerCase();
  if (p === "/" || p === "") return true;

  // Exclude file assets, feeds, or spammy tags
  if (/\.(png|jpg|jpeg|svg|gif|webp|pdf|zip|xml|json|txt|css|js)$/i.test(p))
    return false;
  if (
    p.includes("/wp-content/") ||
    p.includes("/cdn-cgi/") ||
    p.includes("/tag/") ||
    p.includes("/author/") ||
    p.includes("/category/")
  )
    return false;
  if (
    p.includes("/login") ||
    p.includes("/signup") ||
    p.includes("/register") ||
    p.includes("/auth/") ||
    p.includes("/reset-password") ||
    p.includes("/forgot-password")
  )
    return false;
  if (p.includes("/blog/page/") || p.includes("/news/page/")) return false;

  return true;
}

/**
 * Automatically discovers, parses, and prioritizes routes for a target competitor domain
 */
export async function discoverCompetitorRoutes(
  domain: string,
  maxRoutes = 15,
  customSitemapUrl?: string,
): Promise<DiscoveredRoute[]> {
  const cleanDomain = normalizeDomain(domain);
  const discoveredMap = new Map<string, DiscoveredRoute>();

  // Always include root homepage
  discoveredMap.set("/", {
    url: `https://${cleanDomain}`,
    path: "/",
    pageType: "homepage",
    discoveredVia: "manual",
    priority: 100,
  });

  // 1. Gather sitemap locations
  const sitemapCandidates = new Set<string>();

  // User-provided explicit sitemap URL or path (e.g. site.xml)
  if (customSitemapUrl && customSitemapUrl.trim()) {
    const trimmed = customSitemapUrl.trim();
    const explicitUrl = trimmed.startsWith("http")
      ? trimmed
      : `https://${cleanDomain}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
    sitemapCandidates.add(explicitUrl);
  }

  // From robots.txt
  const robotsSitemaps = await getSitemapsFromRobotsTxt(cleanDomain);
  robotsSitemaps.forEach((s) => sitemapCandidates.add(s));

  // Standard locations including site.xml variants
  sitemapCandidates.add(`https://${cleanDomain}/sitemap.xml`);
  sitemapCandidates.add(`https://${cleanDomain}/site.xml`);
  sitemapCandidates.add(`https://${cleanDomain}/sitemap_index.xml`);
  sitemapCandidates.add(`https://${cleanDomain}/pages-sitemap.xml`);
  sitemapCandidates.add(`https://${cleanDomain}/sitemap/sitemap.xml`);
  sitemapCandidates.add(`https://${cleanDomain}/sitemap/site.xml`);

  // 2. Fetch & parse sitemaps
  for (const sitemapUrl of Array.from(sitemapCandidates)) {
    try {
      const res = await fetch(sitemapUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; MotivechoBot/1.0; +https://motivecho.com)",
          Accept:
            "text/xml,application/xml,application/xhtml+xml,text/html;q=0.9",
        },
        signal: AbortSignal.timeout(8000),
      });

      if (!res.ok) continue;
      const xmlText = await res.text();
      const rawUrls = extractUrlsFromXml(xmlText);

      // Check if this sitemap is an index containing sub-sitemaps
      const subSitemaps = rawUrls.filter(
        (u) => u.endsWith(".xml") && u !== sitemapUrl,
      );
      const pageUrls = rawUrls.filter((u) => !u.endsWith(".xml"));

      for (const pageUrl of pageUrls) {
        try {
          const parsed = new URL(pageUrl);
          const hostname = normalizeDomain(parsed.hostname);
          if (
            hostname === cleanDomain ||
            hostname.endsWith(`.${cleanDomain}`)
          ) {
            const path = parsed.pathname.replace(/\/$/, "") || "/";
            if (isUsefulRoute(path) && !discoveredMap.has(path)) {
              const pageType = inferPageType(path);
              const isHighValue = HIGH_VALUE_PATTERNS.some((re) =>
                re.test(path),
              );
              const priority =
                pageType === "pricing"
                  ? 95
                  : pageType === "changelog"
                    ? 90
                    : isHighValue
                      ? 80
                      : 50;

              discoveredMap.set(path, {
                url: `${parsed.protocol}//${parsed.hostname}${path}`,
                path,
                pageType,
                discoveredVia: "sitemap",
                priority,
              });
            }
          }
        } catch {
          // ignore malformed url
        }
      }

      // If we found a few high priority pages, we don't need to recursively scan every sub-sitemap
      if (discoveredMap.size >= maxRoutes * 2) break;

      // Scan up to 2 sub-sitemaps (e.g. pages-sitemap)
      for (const subSitemapUrl of subSitemaps.slice(0, 2)) {
        try {
          const subRes = await fetch(subSitemapUrl, {
            signal: AbortSignal.timeout(6000),
          });
          if (subRes.ok) {
            const subXml = await subRes.text();
            const subUrls = extractUrlsFromXml(subXml);
            for (const pUrl of subUrls) {
              const parsed = new URL(pUrl);
              const path = parsed.pathname.replace(/\/$/, "") || "/";
              if (isUsefulRoute(path) && !discoveredMap.has(path)) {
                const pageType = inferPageType(path);
                const isHighValue = HIGH_VALUE_PATTERNS.some((re) =>
                  re.test(path),
                );
                discoveredMap.set(path, {
                  url: `${parsed.protocol}//${parsed.hostname}${path}`,
                  path,
                  pageType,
                  discoveredVia: "sitemap",
                  priority: pageType === "pricing" ? 95 : isHighValue ? 80 : 40,
                });
              }
            }
          }
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore sitemap fetch error
    }
  }

  // 3. Fallback / Augment: Scrape root homepage HTML navigation links
  if (discoveredMap.size < 4) {
    try {
      const homeRes = await fetch(`https://${cleanDomain}`, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Motivecho/1.0",
        },
        signal: AbortSignal.timeout(8000),
      });

      if (homeRes.ok) {
        const homeHtml = await homeRes.text();
        const $ = cheerio.load(homeHtml);

        $("header a[href], nav a[href], footer a[href]").each((_, el) => {
          const href = $(el).attr("href");
          if (!href) return;

          try {
            const resolved = new URL(href, `https://${cleanDomain}`);
            const host = normalizeDomain(resolved.hostname);
            if (host === cleanDomain || host.endsWith(`.${cleanDomain}`)) {
              const path = resolved.pathname.replace(/\/$/, "") || "/";
              if (isUsefulRoute(path) && !discoveredMap.has(path)) {
                const pageType = inferPageType(path);
                const isHighValue = HIGH_VALUE_PATTERNS.some((re) =>
                  re.test(path),
                );
                discoveredMap.set(path, {
                  url: `${resolved.protocol}//${resolved.hostname}${path}`,
                  path,
                  pageType,
                  discoveredVia: "navigation",
                  priority: pageType === "pricing" ? 95 : isHighValue ? 80 : 40,
                });
              }
            }
          } catch {
            // ignore
          }
        });
      }
    } catch {
      // ignore
    }
  }

  // Sort by priority descending and cap at maxRoutes
  const allRoutes = Array.from(discoveredMap.values())
    .sort((a, b) => b.priority - a.priority)
    .slice(0, maxRoutes);

  return allRoutes;
}
