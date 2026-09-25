/**
 * Motivecho Plan Quotas & Crawler Priorities
 * Pro Plan: $49/mo (monthly) | $490/yr (annual, 2 months free)
 */

export const MAX_COMPETITORS_PER_ACCOUNT = 20;
export const MAX_COMPETITORS_FREE = 5;
export const MAX_COMPETITORS_PRO = 20;
export const MAX_SURFACES_PER_COMPETITOR = 5;

/**
 * Crawl Frequencies (in minutes):
 * - Hourly (60 min): High-intent hubs for Pro subscribers.
 * - 6-Hourly (360 min): Secondary commercial surfaces for Pro subscribers.
 * - Daily (1440 min): Default crawl frequency for all free tier surfaces and catalog pages.
 */
export const CRAWL_FREQUENCY = {
  HOURLY: 60,
  SIX_HOURLY: 360,
  DAILY: 1440,
} as const;

export const DEFAULT_CRAWL_FREQUENCY_MINUTES = CRAWL_FREQUENCY.DAILY;

export const HUB_PAGE_TYPES = new Set([
  "pricing",
  "changelog_hub",
  "changelog",
  "homepage",
  "custom",
]);

/**
 * Returns the crawl frequency in minutes for an active surface:
 * - Free tier: 1440 min (Daily), eliminating 429 rate limit pressure
 * - Pro tier: 60 min (Hourly) for hubs, 360 min (6-Hourly) for secondary surfaces
 */
export function getActiveSurfaceCrawlFrequency(
  pageType?: string,
  isPro: boolean = false,
): number {
  if (isPro) {
    if (pageType && HUB_PAGE_TYPES.has(pageType)) {
      return CRAWL_FREQUENCY.HOURLY;
    }
    return CRAWL_FREQUENCY.SIX_HOURLY;
  }
  return CRAWL_FREQUENCY.DAILY;
}

/**
 * Priority scoring system for competitive intelligence.
 * High-value commercial hubs are prioritized over leaves in crawl budgeting.
 * Note: Documentation pages (/docs/*, /api/*) are completely excluded from the system.
 */
export const PAGE_PRIORITY: Record<string, number> = {
  pricing: 98,
  changelog_hub: 95,
  changelog: 95, // legacy alias
  homepage: 90,
  security: 85,
  features: 82,
  compare: 75,
  custom: 70,
  changelog_leaf: 35,
  content: 30,
};

export function getPagePriority(pageType: string): number {
  return PAGE_PRIORITY[pageType] ?? (pageType.endsWith("_leaf") ? 35 : 50);
}
