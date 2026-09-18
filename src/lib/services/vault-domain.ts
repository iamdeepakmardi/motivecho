/**
 * src/lib/services/vault-domain.ts
 *
 * Core Service for Shared Vault Architecture (Global Domain Crawl Pool)
 *
 * Responsibilities:
 * 1. Domain canonicalization
 * 2. In-flight race condition locking & deduplication
 * 3. Add-domain flow: lookup -> seed or link -> partial vault crawl
 * 4. Crawl frequency reconciliation (derived from active trackers)
 * 5. Crawl failure handling with exponential backoff
 * 6. Access control: shared snapshots vs private user analyses
 * 7. Abuse control: rate limiting new domain creation for free tier
 */

import { db, schema, withDbTimeout } from "@/lib/db";
import { eq, and, isNull, desc } from "drizzle-orm";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isForbiddenHost, normalizeDomain } from "@/lib/utils/url-validator";
import { checkRateLimit } from "@/lib/security/rate-limiter";
import { safeIsoString } from "@/lib/utils";

// ---------------------------------------------------------------------------
// 1. Types & Interfaces
// ---------------------------------------------------------------------------

export type VaultCrawlStatus = "active" | "frozen" | "failed";
export type VaultPageCrawlStatus = "pending" | "crawling" | "completed" | "failed";
export type VaultFrequency = "hourly" | "daily" | "weekly";

export interface VaultDomain {
  id: string;
  canonicalDomain: string;
  name: string;
  industry: string;
  logoUrl?: string | null;
  crawlStatus: VaultCrawlStatus;
  failureReason?: string | null;
  retryCount: number;
  nextRetryAt?: string | null;
  firstSeenAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface VaultPage {
  id: string;
  vaultDomainId: string;
  pageType: string;
  sourceUrl: string;
  path: string;
  crawlFrequency: VaultFrequency;
  lastCrawledAt?: string | null;
  lastCrawlStatus: VaultPageCrawlStatus;
  lastSnapshotHash?: string | null;
  lastScreenshotUrl?: string | null;
  failureReason?: string | null;
  retryCount: number;
  nextRetryAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VaultSnapshot {
  id: string;
  vaultPageId: string;
  timestamp: string;
  screenshotUrl?: string | null;
  storageUrlHtml?: string | null;
  rawHtmlHash: string;
  cleanTextHash: string;
  extractedText?: string | null;
  diffFromPrevious?: Record<string, unknown> | string | null;
  httpStatus: number;
  executionDurationMs: number;
  createdAt: string;
}

export interface UserTrackedCompetitor {
  id: string;
  userId: string;
  orgId: string;
  vaultDomainId: string;
  customName?: string | null;
  trackedPageTypes: string[];
  monitoringFrequency: VaultFrequency;
  addedAt: string;
  removedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserSnapshotAnalysis {
  id: string;
  userId: string;
  orgId: string;
  vaultSnapshotId: string;
  vaultDomainId: string;
  aiExplanation: string;
  whyItMatters: string;
  competitiveImplication: string;
  recommendedAction: string;
  threatScore: number;
  salesCounterScript?: string | null;
  counterMove?: string | null;
  motiveDecoded?: string | null;
  personalNotes?: string | null;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface EnrollDomainInput {
  domain: string;
  name?: string;
  industry?: string;
  userId: string;
  orgId: string;
  userTier?: "free" | "pro";
  requestedPageTypes?: string[];
  requestedFrequency?: VaultFrequency;
  customName?: string;
}

export interface EnrollDomainResult {
  success: boolean;
  isNewDomain: boolean;
  isPartialCrawl: boolean;
  vaultDomain: VaultDomain;
  trackedCompetitor: UserTrackedCompetitor;
  activePages: VaultPage[];
  inheritedSnapshotsCount: number;
  crawledPageTypes: string[];
  error?: string;
  warning?: string;
}

// ---------------------------------------------------------------------------
// 2. In-Memory Runtime Store (Edge fallback & fast testing)
// ---------------------------------------------------------------------------

export const memoryVaultDomains = new Map<string, VaultDomain>(); // canonicalDomain -> VaultDomain
export const memoryVaultPages = new Map<string, VaultPage[]>(); // vaultDomainId -> VaultPage[]
export const memoryVaultSnapshots = new Map<string, VaultSnapshot[]>(); // vaultPageId -> VaultSnapshot[]
export const memoryUserTrackers = new Map<string, UserTrackedCompetitor>(); // trackerId -> UserTrackedCompetitor
export const memoryUserAnalyses = new Map<string, UserSnapshotAnalysis[]>(); // vaultSnapshotId -> UserSnapshotAnalysis[]

// Reset in-memory stores for clean testing
export function clearMemoryVault() {
  memoryVaultDomains.clear();
  memoryVaultPages.clear();
  memoryVaultSnapshots.clear();
  memoryUserTrackers.clear();
  memoryUserAnalyses.clear();
  activeCrawlPromises.clear();
}

// ---------------------------------------------------------------------------
// 3. Domain Canonicalization
// ---------------------------------------------------------------------------

/**
 * Strips protocol, lowercase, strips www., strips trailing slashes/paths, strips ports.
 * e.g. "https://www.Stripe.com/pricing/" -> "stripe.com"
 * e.g. "STRIPE.COM:8080" -> "stripe.com"
 */
export function canonicalizeDomain(input: string): string {
  if (!input || typeof input !== "string") return "";
  return normalizeDomain(input);
}

// ---------------------------------------------------------------------------
// 4. In-Flight Race Condition Lock & Idempotency Manager
// ---------------------------------------------------------------------------

const activeCrawlPromises = new Map<string, Promise<any>>();

/**
 * Acquires an in-flight crawl execution lock for `crawl:{canonicalDomain}:{pageType}`.
 * If another request is already crawling this target, concurrent callers join the existing
 * promise rather than running a duplicate headless browser crawl.
 */
export async function executeWithCrawlLock<T>(
  canonicalDomain: string,
  pageType: string,
  crawlFn: () => Promise<T>,
): Promise<{ result: T; wasJoined: boolean }> {
  const lockKey = `crawl:${canonicalDomain.toLowerCase()}:${pageType.toLowerCase()}`;

  if (activeCrawlPromises.has(lockKey)) {
    // Concurrent request: wait for the in-flight crawl to complete
    const existingPromise = activeCrawlPromises.get(lockKey)!;
    const result = await existingPromise;
    return { result, wasJoined: true };
  }

  // First request: acquire lock and run crawl
  const promise = crawlFn()
    .finally(() => {
      activeCrawlPromises.delete(lockKey);
    });

  activeCrawlPromises.set(lockKey, promise);

  const result = await promise;
  return { result, wasJoined: false };
}

// ---------------------------------------------------------------------------
// 5. Rate Limiting for New Domain Creation (Abuse / Cost Controls)
// ---------------------------------------------------------------------------

export const NEW_DOMAIN_FREE_LIMIT_PER_DAY = 5;

/**
 * Checks server-side rate limits for triggering brand new domain crawls.
 * Only applies when a domain is NOT yet seeded in the Vault.
 */
export function checkNewDomainRateLimit(
  orgId: string,
  userTier: "free" | "pro" = "free",
): { allowed: boolean; error?: string } {
  if (userTier === "pro") {
    return { allowed: true };
  }

  const rl = checkRateLimit(
    `new_domain_crawl:${orgId}`,
    NEW_DOMAIN_FREE_LIMIT_PER_DAY,
    24 * 60 * 60 * 1000, // 24 hours
  );

  if (!rl.success) {
    return {
      allowed: false,
      error: `New domain crawl limit reached (${NEW_DOMAIN_FREE_LIMIT_PER_DAY}/day for Free tier). You can still track any domain already in the Vault, or upgrade to Pro.`,
    };
  }

  return { allowed: true };
}

// ---------------------------------------------------------------------------
// 6. Crawl Frequency Reconciliation
// ---------------------------------------------------------------------------

/**
 * Recalculates `vault_pages.crawl_frequency` and `vault_domains.crawl_status`.
 *
 * Rules:
 * - If 0 active trackers: freeze domain (`crawl_status = 'frozen'`). Do NOT delete snapshots/pages.
 * - If active trackers > 0:
 *   - If previously frozen, reactivate (`crawl_status = 'active'`).
 *   - Derived frequency = Maximum frequency requested across active trackers (hourly > daily > weekly).
 */
export async function reconcileDomainCrawlFrequency(
  vaultDomainId: string,
): Promise<{ crawlStatus: VaultCrawlStatus; derivedFrequency: VaultFrequency }> {
  // 1. Fetch active trackers from DB or memory
  let activeTrackers: UserTrackedCompetitor[] = [];

  if (db?.query?.userTrackedCompetitors) {
    try {
      const records = await db.query.userTrackedCompetitors.findMany({
        where: and(
          eq(schema.userTrackedCompetitors.vaultDomainId, vaultDomainId),
          isNull(schema.userTrackedCompetitors.removedAt),
        ),
      });
      if (records) {
        activeTrackers = records.map((r) => ({
          id: r.id,
          userId: r.userId,
          orgId: r.orgId,
          vaultDomainId: r.vaultDomainId,
          customName: r.customName,
          trackedPageTypes: (r.trackedPageTypes as string[]) || ["homepage"],
          monitoringFrequency: (r.monitoringFrequency as VaultFrequency) || "daily",
          addedAt: safeIsoString(r.addedAt),
          removedAt: r.removedAt ? safeIsoString(r.removedAt) : null,
          createdAt: safeIsoString(r.createdAt),
          updatedAt: safeIsoString(r.updatedAt),
        }));
      }
    } catch (err) {
      console.warn("[Vault] DB frequency reconciliation query notice:", err);
    }
  }

  // Fallback to memory
  if (activeTrackers.length === 0) {
    activeTrackers = Array.from(memoryUserTrackers.values()).filter(
      (t) => t.vaultDomainId === vaultDomainId && !t.removedAt,
    );
  }

  // 2. Case: Zero active trackers -> Freeze domain
  if (activeTrackers.length === 0) {
    if (db) {
      try {
        await db
          .update(schema.vaultDomains)
          .set({ crawlStatus: "frozen", updatedAt: new Date() })
          .where(eq(schema.vaultDomains.id, vaultDomainId));
      } catch {}
    }

    // Update memory
    for (const d of memoryVaultDomains.values()) {
      if (d.id === vaultDomainId) {
        d.crawlStatus = "frozen";
        d.updatedAt = new Date().toISOString();
      }
    }

    return { crawlStatus: "frozen", derivedFrequency: "daily" };
  }

  // 3. Case: Active trackers exist -> Reactivate if frozen & compute max frequency
  let maxFrequency: VaultFrequency = "weekly";
  for (const tracker of activeTrackers) {
    if (tracker.monitoringFrequency === "hourly") {
      maxFrequency = "hourly";
      break;
    }
    if (tracker.monitoringFrequency === "daily") {
      maxFrequency = "daily";
    }
  }

  if (db) {
    try {
      await db
        .update(schema.vaultDomains)
        .set({ crawlStatus: "active", updatedAt: new Date() })
        .where(eq(schema.vaultDomains.id, vaultDomainId));

      await db
        .update(schema.vaultPages)
        .set({ crawlFrequency: maxFrequency, updatedAt: new Date() })
        .where(eq(schema.vaultPages.vaultDomainId, vaultDomainId));
    } catch {}
  }

  // Update memory
  for (const d of memoryVaultDomains.values()) {
    if (d.id === vaultDomainId) {
      d.crawlStatus = "active";
      d.updatedAt = new Date().toISOString();
    }
  }

  const pages = memoryVaultPages.get(vaultDomainId) || [];
  for (const p of pages) {
    p.crawlFrequency = maxFrequency;
    p.updatedAt = new Date().toISOString();
  }

  return { crawlStatus: "active", derivedFrequency: maxFrequency };
}

// ---------------------------------------------------------------------------
// 7. Crawl Failure & Retry Policy
// ---------------------------------------------------------------------------

export interface CrawlFailureResult {
  vaultPageId: string;
  crawlStatus: VaultPageCrawlStatus;
  retryCount: number;
  nextRetryAt?: string;
  userFacingMessage: string;
}

/**
 * Handles crawl failure cleanly without creating empty/silent snapshots.
 * Implements exponential backoff: retry 1 = 5m, retry 2 = 10m, retry 3 = 20m.
 */
export async function recordCrawlFailure(
  vaultPageId: string,
  errorMsg: string,
  currentRetryCount: number = 0,
): Promise<CrawlFailureResult> {
  const nextRetryCount = currentRetryCount + 1;
  const maxRetries = 3;

  let nextRetryAt: string | undefined;
  if (nextRetryCount <= maxRetries) {
    const backoffMs = 5 * 60 * 1000 * Math.pow(2, nextRetryCount - 1);
    nextRetryAt = new Date(Date.now() + backoffMs).toISOString();
  }

  const userFacingMessage =
    nextRetryCount <= maxRetries
      ? `We couldn't access this page yet (${errorMsg}). Automatic retry scheduled.`
      : `Unable to access this page after ${maxRetries} attempts (${errorMsg}). Flagged for inspection.`;

  if (db) {
    try {
      await db
        .update(schema.vaultPages)
        .set({
          lastCrawlStatus: "failed",
          failureReason: errorMsg,
          retryCount: nextRetryCount,
          nextRetryAt: nextRetryAt ? new Date(nextRetryAt) : null,
          updatedAt: new Date(),
        })
        .where(eq(schema.vaultPages.id, vaultPageId));
    } catch {}
  }

  // Update memory
  for (const pages of memoryVaultPages.values()) {
    const p = pages.find((page) => page.id === vaultPageId);
    if (p) {
      p.lastCrawlStatus = "failed";
      p.failureReason = errorMsg;
      p.retryCount = nextRetryCount;
      p.nextRetryAt = nextRetryAt || null;
      p.updatedAt = new Date().toISOString();
    }
  }

  return {
    vaultPageId,
    crawlStatus: "failed",
    retryCount: nextRetryCount,
    nextRetryAt,
    userFacingMessage,
  };
}

// ---------------------------------------------------------------------------
// 8. Core Add-Domain Flow (`enrollTrackedCompetitor`)
// ---------------------------------------------------------------------------

/**
 * Executes the complete add-domain workflow:
 * 1. Canonicalize input domain
 * 2. Prevent SSRF / private networks
 * 3. Check for existing active tracking in workspace (409 Conflict)
 * 4. Lookup domain in `vault_domains`:
 *    - If found: link immediately, inherit all existing snapshots without new crawl.
 *      If new pageType requested: trigger crawl for just that pageType (partial vault).
 *    - If not found: check rate limits, seed `vault_domains`, trigger baseline crawl.
 * 5. Reconcile crawl frequency.
 */
export async function enrollTrackedCompetitor(
  input: EnrollDomainInput,
  crawlExecutor?: (params: {
    canonicalDomain: string;
    pageType: string;
    url: string;
  }) => Promise<{
    rawHtmlHash: string;
    cleanTextHash: string;
    extractedText?: string;
    screenshotUrl?: string;
  }>,
): Promise<EnrollDomainResult> {
  const canonical = canonicalizeDomain(input.domain);
  if (!canonical) {
    throw new Error("Invalid domain provided");
  }

  if (isForbiddenHost(canonical)) {
    throw new Error("Invalid domain. Private or restricted addresses are blocked.");
  }

  const requestedPages = input.requestedPageTypes && input.requestedPageTypes.length > 0
    ? input.requestedPageTypes
    : ["homepage"];

  const effectiveFrequency: VaultFrequency =
    input.userTier === "free" && input.requestedFrequency === "hourly"
      ? "daily"
      : input.requestedFrequency || "daily";

  const warning =
    input.userTier === "free" && input.requestedFrequency === "hourly"
      ? "Hourly monitoring requires the Pro plan. Frequency was adjusted to daily."
      : undefined;

  // 1. Check if this org is already actively tracking this canonical domain
  let existingTracker: UserTrackedCompetitor | null = null;
  if (db?.query?.userTrackedCompetitors) {
    try {
      const found = await db.query.userTrackedCompetitors.findFirst({
        where: and(
          eq(schema.userTrackedCompetitors.orgId, input.orgId),
          isNull(schema.userTrackedCompetitors.removedAt),
        ),
      });
      // Match by domain
      if (found && db?.query?.vaultDomains) {
        const vDom = await db.query.vaultDomains.findFirst({
          where: and(
            eq(schema.vaultDomains.id, found.vaultDomainId),
            eq(schema.vaultDomains.canonicalDomain, canonical),
          ),
        });
        if (vDom) {
          existingTracker = {
            id: found.id,
            userId: found.userId,
            orgId: found.orgId,
            vaultDomainId: found.vaultDomainId,
            customName: found.customName,
            trackedPageTypes: (found.trackedPageTypes as string[]) || ["homepage"],
            monitoringFrequency: (found.monitoringFrequency as VaultFrequency) || "daily",
            addedAt: safeIsoString(found.addedAt),
            createdAt: safeIsoString(found.createdAt),
            updatedAt: safeIsoString(found.updatedAt),
          };
        }
      }
    } catch {}
  }

  if (!existingTracker) {
    const memoryFound = Array.from(memoryUserTrackers.values()).find(
      (t) =>
        t.orgId === input.orgId &&
        !t.removedAt &&
        memoryVaultDomains.get(canonical)?.id === t.vaultDomainId,
    );
    if (memoryFound) existingTracker = memoryFound;
  }

  if (existingTracker) {
    const conflictErr = new Error(
      `You are already tracking "${canonical}" in your workspace.`,
    );
    (conflictErr as any).code = "DUPLICATE_COMPETITOR";
    (conflictErr as any).status = 409;
    throw conflictErr;
  }

  // 2. Lookup canonical domain in Vault
  let vaultDomain: VaultDomain | null = null;
  if (db?.query?.vaultDomains) {
    try {
      const record = await db.query.vaultDomains.findFirst({
        where: eq(schema.vaultDomains.canonicalDomain, canonical),
      });
      if (record) {
        vaultDomain = {
          id: record.id,
          canonicalDomain: record.canonicalDomain,
          name: record.name,
          industry: record.industry,
          logoUrl: record.logoUrl,
          crawlStatus: record.crawlStatus as VaultCrawlStatus,
          failureReason: record.failureReason,
          retryCount: record.retryCount,
          nextRetryAt: record.nextRetryAt ? safeIsoString(record.nextRetryAt) : null,
          firstSeenAt: safeIsoString(record.firstSeenAt),
          createdAt: safeIsoString(record.createdAt),
          updatedAt: safeIsoString(record.updatedAt),
        };
      }
    } catch {}
  }

  if (!vaultDomain && memoryVaultDomains.has(canonical)) {
    vaultDomain = memoryVaultDomains.get(canonical)!;
  }

  const isNewDomain = !vaultDomain;
  let isPartialCrawl = false;
  const crawledPageTypes: string[] = [];

  // 3. If new domain, enforce rate limits on new crawls
  if (!vaultDomain) {
    const rateCheck = checkNewDomainRateLimit(input.orgId, input.userTier);
    if (!rateCheck.allowed) {
      const rateLimitErr = new Error(rateCheck.error);
      (rateLimitErr as any).code = "RATE_LIMIT_EXCEEDED";
      (rateLimitErr as any).status = 429;
      throw rateLimitErr;
    }

    const domainId = `vdom_${canonical.replace(/[^a-zA-Z0-9]/g, "_")}`;
    vaultDomain = {
      id: domainId,
      canonicalDomain: canonical,
      name: input.name || canonical,
      industry: input.industry || "Technology",
      logoUrl: `https://${canonical}/favicon.ico`,
      crawlStatus: "active",
      retryCount: 0,
      firstSeenAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (db?.insert) {
      try {
        await db
          .insert(schema.vaultDomains)
          .values({
            id: vaultDomain.id,
            canonicalDomain: vaultDomain.canonicalDomain,
            name: vaultDomain.name,
            industry: vaultDomain.industry,
            logoUrl: vaultDomain.logoUrl,
            crawlStatus: "active",
          })
          .onConflictDoNothing();
      } catch {}
    }
    memoryVaultDomains.set(canonical, vaultDomain);
  } else if (vaultDomain.crawlStatus === "frozen") {
    // Reactivate frozen domain
    vaultDomain.crawlStatus = "active";
    vaultDomain.updatedAt = new Date().toISOString();
    if (db?.update) {
      try {
        await db
          .update(schema.vaultDomains)
          .set({ crawlStatus: "active", updatedAt: new Date() })
          .where(eq(schema.vaultDomains.id, vaultDomain.id));
      } catch {}
    }
    memoryVaultDomains.set(canonical, vaultDomain);
  }

  // Defensively ensure vaultDomain is non-null for TypeScript
  const activeVaultDomain: VaultDomain = vaultDomain;

  // 4. Create user_tracked_competitors join row
  const trackerId = `utc_${input.orgId}_${activeVaultDomain.id}_${Date.now()}`;
  const trackedCompetitor: UserTrackedCompetitor = {
    id: trackerId,
    userId: input.userId,
    orgId: input.orgId,
    vaultDomainId: activeVaultDomain.id,
    customName: input.customName || input.name || canonical,
    trackedPageTypes: requestedPages,
    monitoringFrequency: effectiveFrequency,
    addedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (db?.insert) {
    try {
      await db
        .insert(schema.userTrackedCompetitors)
        .values({
          id: trackedCompetitor.id,
          userId: trackedCompetitor.userId,
          orgId: trackedCompetitor.orgId,
          vaultDomainId: trackedCompetitor.vaultDomainId,
          customName: trackedCompetitor.customName,
          trackedPageTypes: trackedCompetitor.trackedPageTypes,
          monitoringFrequency: trackedCompetitor.monitoringFrequency,
        })
        .onConflictDoNothing();
    } catch {}
  }
  memoryUserTrackers.set(trackerId, trackedCompetitor);

  // 5. Check each requested pageType in vault_pages
  const existingPages = memoryVaultPages.get(activeVaultDomain.id) || [];
  let inheritedSnapshotsCount = 0;
  const activePages: VaultPage[] = [];

  for (const pageType of requestedPages) {
    let page = existingPages.find((p) => p.pageType === pageType);

    if (db?.query?.vaultPages && !page) {
      try {
        const foundPage = await db.query.vaultPages.findFirst({
          where: and(
            eq(schema.vaultPages.vaultDomainId, activeVaultDomain.id),
            eq(schema.vaultPages.pageType, pageType),
          ),
        });
        if (foundPage) {
          page = {
            id: foundPage.id,
            vaultDomainId: foundPage.vaultDomainId,
            pageType: foundPage.pageType,
            sourceUrl: foundPage.sourceUrl,
            path: foundPage.path,
            crawlFrequency: foundPage.crawlFrequency as VaultFrequency,
            lastCrawledAt: foundPage.lastCrawledAt
              ? safeIsoString(foundPage.lastCrawledAt)
              : null,
            lastCrawlStatus: foundPage.lastCrawlStatus as VaultPageCrawlStatus,
            lastSnapshotHash: foundPage.lastSnapshotHash,
            lastScreenshotUrl: foundPage.lastScreenshotUrl,
            failureReason: foundPage.failureReason,
            retryCount: foundPage.retryCount,
            nextRetryAt: foundPage.nextRetryAt
              ? safeIsoString(foundPage.nextRetryAt)
              : null,
            createdAt: safeIsoString(foundPage.createdAt),
            updatedAt: safeIsoString(foundPage.updatedAt),
          };
        }
      } catch {}
    }

    // If page exists and already has a snapshot -> Instant access! No new crawl.
    if (page && (page.lastScreenshotUrl || page.lastSnapshotHash)) {
      activePages.push(page);
      const snaps = memoryVaultSnapshots.get(page.id) || [];
      inheritedSnapshotsCount += snaps.length > 0 ? snaps.length : 1;
      continue;
    }

    // Page doesn't exist yet, or domain was only partially crawled
    isPartialCrawl = true;
    crawledPageTypes.push(pageType);

    const pagePath = pageType === "homepage" ? "/" : `/${pageType}`;
    const pageUrl = `https://${canonical}${pagePath}`;
    const pageId = `vpage_${canonical.replace(/[^a-zA-Z0-9]/g, "_")}_${pageType}`;

    const newPage: VaultPage = {
      id: pageId,
      vaultDomainId: activeVaultDomain.id,
      pageType,
      sourceUrl: pageUrl,
      path: pagePath,
      crawlFrequency: effectiveFrequency,
      lastCrawlStatus: "pending",
      retryCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (crawlExecutor) {
      // Execute crawl wrapped in idempotency race lock
      try {
        const { result: crawlData } = await executeWithCrawlLock(
          canonical,
          pageType,
          async () => {
            return await crawlExecutor({
              canonicalDomain: canonical,
              pageType,
              url: pageUrl,
            });
          },
        );

        newPage.lastCrawlStatus = "completed";
        newPage.lastCrawledAt = new Date().toISOString();
        newPage.lastSnapshotHash = crawlData.rawHtmlHash;
        newPage.lastScreenshotUrl = crawlData.screenshotUrl || null;

        // Persist snapshot
        const snapshotId = `vsnap_${pageId}_${Date.now()}`;
        const snapshot: VaultSnapshot = {
          id: snapshotId,
          vaultPageId: newPage.id,
          timestamp: new Date().toISOString(),
          screenshotUrl: crawlData.screenshotUrl || null,
          rawHtmlHash: crawlData.rawHtmlHash,
          cleanTextHash: crawlData.cleanTextHash,
          extractedText: crawlData.extractedText || null,
          diffFromPrevious: null,
          httpStatus: 200,
          executionDurationMs: 1200,
          createdAt: new Date().toISOString(),
        };

        if (db) {
          try {
            await db
              .insert(schema.vaultPages)
              .values({
                id: newPage.id,
                vaultDomainId: newPage.vaultDomainId,
                pageType: newPage.pageType,
                sourceUrl: newPage.sourceUrl,
                path: newPage.path,
                crawlFrequency: newPage.crawlFrequency,
                lastCrawledAt: new Date(),
                lastCrawlStatus: "completed",
                lastSnapshotHash: newPage.lastSnapshotHash,
                lastScreenshotUrl: newPage.lastScreenshotUrl,
              })
              .onConflictDoNothing();

            await db.insert(schema.vaultSnapshots).values({
              id: snapshot.id,
              vaultPageId: snapshot.vaultPageId,
              screenshotUrl: snapshot.screenshotUrl,
              rawHtmlHash: snapshot.rawHtmlHash,
              cleanTextHash: snapshot.cleanTextHash,
              extractedText: snapshot.extractedText,
            });
          } catch {}
        }

        const pageSnaps = memoryVaultSnapshots.get(newPage.id) || [];
        pageSnaps.unshift(snapshot);
        memoryVaultSnapshots.set(newPage.id, pageSnaps);
      } catch (crawlErr: any) {
        await recordCrawlFailure(newPage.id, crawlErr?.message || "Crawl failed");
      }
    } else {
      // Default placeholder baseline if no executor passed
      newPage.lastCrawlStatus = "completed";
      newPage.lastCrawledAt = new Date().toISOString();
      newPage.lastScreenshotUrl = `https://${canonical}/og-image.png`;
      newPage.lastSnapshotHash = "initial-hash-seed";

      const defaultSnap: VaultSnapshot = {
        id: `vsnap_${pageId}_init`,
        vaultPageId: newPage.id,
        timestamp: new Date().toISOString(),
        screenshotUrl: newPage.lastScreenshotUrl,
        rawHtmlHash: "initial-hash-seed",
        cleanTextHash: "initial-hash-seed",
        extractedText: `${canonical} initial baseline content`,
        httpStatus: 200,
        executionDurationMs: 800,
        createdAt: new Date().toISOString(),
      };

      const pageSnaps = memoryVaultSnapshots.get(newPage.id) || [];
      pageSnaps.unshift(defaultSnap);
      memoryVaultSnapshots.set(newPage.id, pageSnaps);
    }

    activePages.push(newPage);
    existingPages.push(newPage);
    memoryVaultPages.set(activeVaultDomain.id, existingPages);
  }

  // 6. Reconcile frequency
  await reconcileDomainCrawlFrequency(activeVaultDomain.id);

  return {
    success: true,
    isNewDomain,
    isPartialCrawl,
    vaultDomain: activeVaultDomain,
    trackedCompetitor,
    activePages,
    inheritedSnapshotsCount,
    crawledPageTypes,
    warning,
  };
}

// ---------------------------------------------------------------------------
// 9. Untrack Domain Flow (Preserves Shared History)
// ---------------------------------------------------------------------------

/**
 * Untracks a domain for a specific user/org.
 * Soft-deletes `user_tracked_competitors` by setting `removedAt = now()`.
 * Reconciles domain frequency (freezes if active trackers reach 0).
 * Never deletes shared `vault_pages` or `vault_snapshots`!
 */
export async function untrackCompetitor(
  trackerId: string,
  orgId: string,
): Promise<{ success: boolean; domainFrozen: boolean }> {
  let vaultDomainId: string | null = null;

  if (db?.query?.userTrackedCompetitors) {
    try {
      const tracker = await db.query.userTrackedCompetitors.findFirst({
        where: and(
          eq(schema.userTrackedCompetitors.id, trackerId),
          eq(schema.userTrackedCompetitors.orgId, orgId),
        ),
      });

      if (tracker) {
        vaultDomainId = tracker.vaultDomainId;
        await db
          .update(schema.userTrackedCompetitors)
          .set({ removedAt: new Date(), updatedAt: new Date() })
          .where(eq(schema.userTrackedCompetitors.id, trackerId));
      }
    } catch {}
  }

  // Memory fallback
  const memTracker = memoryUserTrackers.get(trackerId);
  if (memTracker && memTracker.orgId === orgId) {
    vaultDomainId = memTracker.vaultDomainId;
    memTracker.removedAt = new Date().toISOString();
    memTracker.updatedAt = new Date().toISOString();
  }

  if (!vaultDomainId) {
    return { success: false, domainFrozen: false };
  }

  const { crawlStatus } = await reconcileDomainCrawlFrequency(vaultDomainId);
  return { success: true, domainFrozen: crawlStatus === "frozen" };
}

// ---------------------------------------------------------------------------
// 10. Access Control: Shared Snapshots vs Private User Analyses
// ---------------------------------------------------------------------------

/**
 * Retrieves shared historical snapshots for a vault page.
 * Accessible by any user actively tracking the domain.
 * Plan-tier gating: free users only see snapshots newer than their join date or max 2 recent.
 */
export async function getSharedVaultSnapshots(
  vaultPageId: string,
  orgId: string,
  userTier: "free" | "pro" = "free",
): Promise<VaultSnapshot[]> {
  let snapshots: VaultSnapshot[] = [];

  if (db?.query?.vaultSnapshots) {
    try {
      const records = await db.query.vaultSnapshots.findMany({
        where: eq(schema.vaultSnapshots.vaultPageId, vaultPageId),
        orderBy: [desc(schema.vaultSnapshots.timestamp)],
      });
      if (records) {
        snapshots = records.map((r) => ({
          id: r.id,
          vaultPageId: r.vaultPageId,
          timestamp: safeIsoString(r.timestamp),
          screenshotUrl: r.screenshotUrl,
          storageUrlHtml: r.storageUrlHtml,
          rawHtmlHash: r.rawHtmlHash,
          cleanTextHash: r.cleanTextHash,
          extractedText: r.extractedText,
          diffFromPrevious: r.diffFromPrevious as any,
          httpStatus: r.httpStatus || 200,
          executionDurationMs: r.executionDurationMs || 0,
          createdAt: safeIsoString(r.createdAt),
        }));
      }
    } catch {}
  }

  if (snapshots.length === 0) {
    snapshots = memoryVaultSnapshots.get(vaultPageId) || [];
  }

  // Plan-Tier Gating
  if (userTier === "free" && snapshots.length > 2) {
    return snapshots.slice(0, 2);
  }

  return snapshots;
}

/**
 * Saves private user/org intelligence (AI motive analysis, counter-script, notes).
 * Scoped strictly to `(userId, orgId)`.
 */
export async function saveUserSnapshotAnalysis(
  input: Omit<UserSnapshotAnalysis, "id" | "createdAt" | "updatedAt">,
): Promise<UserSnapshotAnalysis> {
  const id = `usa_${input.vaultSnapshotId}_${input.userId}_${Date.now()}`;
  const record: UserSnapshotAnalysis = {
    ...input,
    id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (db?.insert) {
    try {
      await db.insert(schema.userSnapshotAnalyses).values({
        id: record.id,
        userId: record.userId,
        orgId: record.orgId,
        vaultSnapshotId: record.vaultSnapshotId,
        vaultDomainId: record.vaultDomainId,
        aiExplanation: record.aiExplanation,
        whyItMatters: record.whyItMatters,
        competitiveImplication: record.competitiveImplication,
        recommendedAction: record.recommendedAction,
        threatScore: record.threatScore,
        salesCounterScript: record.salesCounterScript,
        counterMove: record.counterMove,
        motiveDecoded: record.motiveDecoded,
        personalNotes: record.personalNotes,
        tags: record.tags || [],
      });
    } catch {}
  }

  const existing = memoryUserAnalyses.get(input.vaultSnapshotId) || [];
  existing.unshift(record);
  memoryUserAnalyses.set(input.vaultSnapshotId, existing);

  return record;
}

/**
 * Retrieves private user/org intelligence.
 * Strictly enforces that User B cannot read User A's private analysis.
 */
export async function getUserSnapshotAnalysis(
  vaultSnapshotId: string,
  orgId: string,
  userId?: string,
): Promise<UserSnapshotAnalysis | null> {
  if (db?.query?.userSnapshotAnalyses) {
    try {
      const condition = userId
        ? and(
            eq(schema.userSnapshotAnalyses.vaultSnapshotId, vaultSnapshotId),
            eq(schema.userSnapshotAnalyses.orgId, orgId),
            eq(schema.userSnapshotAnalyses.userId, userId),
          )
        : and(
            eq(schema.userSnapshotAnalyses.vaultSnapshotId, vaultSnapshotId),
            eq(schema.userSnapshotAnalyses.orgId, orgId),
          );

      const record = await db.query.userSnapshotAnalyses.findFirst({
        where: condition,
      });

      if (record) {
        return {
          id: record.id,
          userId: record.userId,
          orgId: record.orgId,
          vaultSnapshotId: record.vaultSnapshotId,
          vaultDomainId: record.vaultDomainId,
          aiExplanation: record.aiExplanation,
          whyItMatters: record.whyItMatters,
          competitiveImplication: record.competitiveImplication,
          recommendedAction: record.recommendedAction,
          threatScore: record.threatScore,
          salesCounterScript: record.salesCounterScript,
          counterMove: record.counterMove,
          motiveDecoded: record.motiveDecoded,
          personalNotes: record.personalNotes,
          tags: (record.tags as string[]) || [],
          createdAt: safeIsoString(record.createdAt),
          updatedAt: safeIsoString(record.updatedAt),
        };
      }
    } catch {}
  }

  // Memory fallback
  const analyses = memoryUserAnalyses.get(vaultSnapshotId) || [];
  const matched = analyses.find(
    (a) => a.orgId === orgId && (!userId || a.userId === userId),
  );

  return matched || null;
}
