/**
 * Motivecho Plan Quotas & Crawler Priorities
 * Pro Plan: $42/mo (monthly) | $510/yr (annual, 15% off)
 */

export const MAX_COMPETITORS_PER_ACCOUNT = 20;
export const MAX_SURFACES_PER_COMPETITOR = 10;

/**
 * Crawl Frequencies (in minutes):
 * - Hourly (60 min): High-intent hubs where competitors push pricing changes, changelog releases, or homepage repositioning.
 * - 6-Hourly (360 min): Secondary commercial surfaces (features, security, compare, leaves).
 * - Daily (1440 min): Unmetered Radar Vault catalog pages.
 */
export const CRAWL_FREQUENCY = {
  HOURLY: 60,
  SIX_HOURLY: 360,
  DAILY: 1440,
} as const;

export const DEFAULT_CRAWL_FREQUENCY_MINUTES = CRAWL_FREQUENCY.HOURLY; // Backwards-compatible fallback

export const HUB_PAGE_TYPES = new Set([
  "pricing",
  "changelog_hub",
  "changelog",
  "homepage",
  "custom",
]);

/**
 * Returns the crawl frequency in minutes for an active surface:
 * Hubs (pricing, changelog, homepage, custom) -> 60 min (Hourly)
 * Secondary surfaces (features, security, compare, leaves) -> 360 min (Every 6 hours)
 */
export function getActiveSurfaceCrawlFrequency(pageType: string): number {
  if (HUB_PAGE_TYPES.has(pageType)) {
    return CRAWL_FREQUENCY.HOURLY;
  }
  return CRAWL_FREQUENCY.SIX_HOURLY;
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
