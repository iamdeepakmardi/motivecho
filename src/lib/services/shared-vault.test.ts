import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  canonicalizeDomain,
  enrollTrackedCompetitor,
  untrackCompetitor,
  reconcileDomainCrawlFrequency,
  recordCrawlFailure,
  getSharedVaultSnapshots,
  saveUserSnapshotAnalysis,
  getUserSnapshotAnalysis,
  checkNewDomainRateLimit,
  clearMemoryVault,
  executeWithCrawlLock,
  NEW_DOMAIN_FREE_LIMIT_PER_DAY,
} from "./vault-domain";

describe("Shared Vault Architecture (Global Domain Crawl Pool)", () => {
  beforeEach(() => {
    clearMemoryVault();
    vi.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // 1. Domain Normalization Edge Cases
  // -------------------------------------------------------------------------
  describe("Domain Normalization & Canonicalization", () => {
    it("normalizes uppercase, protocols, www, trailing slashes, and paths", () => {
      expect(canonicalizeDomain("https://www.Stripe.com/")).toBe("stripe.com");
      expect(canonicalizeDomain("http://stripe.com")).toBe("stripe.com");
      expect(canonicalizeDomain("STRIPE.COM")).toBe("stripe.com");
      expect(canonicalizeDomain("https://Stripe.com/pricing/enterprise")).toBe("stripe.com");
      expect(canonicalizeDomain("  www.linear.app/changelog  ")).toBe("linear.app");
      expect(canonicalizeDomain("https://posthog.com:443/features")).toBe("posthog.com");
    });

    it("ensures two users entering different URL formats resolve to the exact same canonical domain", () => {
      const inputA = "https://www.Notion.so/pricing";
      const inputB = "notion.so";
      expect(canonicalizeDomain(inputA)).toBe(canonicalizeDomain(inputB));
    });
  });

  // -------------------------------------------------------------------------
  // 2. Race Condition Locking & Deduplication
  // -------------------------------------------------------------------------
  describe("Race Condition Handling & Idempotency", () => {
    it("joins in-flight crawls so concurrent requests do not duplicate crawl jobs", async () => {
      let crawlExecutionCount = 0;

      const mockCrawlExecutor = async () => {
        crawlExecutionCount++;
        // Simulate crawl network latency
        await new Promise((resolve) => setTimeout(resolve, 50));
        return {
          rawHtmlHash: "hash-concurrent-123",
          cleanTextHash: "hash-concurrent-123",
          extractedText: "Stripe Developer Platform",
          screenshotUrl: "https://storage.motivecho.com/stripe-baseline.webp",
        };
      };

      // Two users trigger add-domain for 'stripe.com' simultaneously
      const [resultA, resultB] = await Promise.all([
        enrollTrackedCompetitor(
          {
            domain: "https://stripe.com",
            userId: "user-1",
            orgId: "org-alpha",
            requestedPageTypes: ["homepage"],
          },
          mockCrawlExecutor,
        ),
        enrollTrackedCompetitor(
          {
            domain: "stripe.com",
            userId: "user-2",
            orgId: "org-beta",
            requestedPageTypes: ["homepage"],
          },
          mockCrawlExecutor,
        ),
      ]);

      // Exactly 1 crawl execution occurred despite 2 concurrent requests
      expect(crawlExecutionCount).toBe(1);

      // Both users successfully enrolled and linked to the same canonical vault domain
      expect(resultA.vaultDomain.id).toBe(resultB.vaultDomain.id);
      expect(resultA.vaultDomain.canonicalDomain).toBe("stripe.com");
      expect(resultB.vaultDomain.canonicalDomain).toBe("stripe.com");

      // Both users have access to the page
      expect(resultA.activePages[0].lastScreenshotUrl).toBe(
        "https://storage.motivecho.com/stripe-baseline.webp",
      );
      expect(resultB.activePages[0].lastScreenshotUrl).toBe(
        "https://storage.motivecho.com/stripe-baseline.webp",
      );
    });

    it("prevents the same organization from actively tracking a domain twice (409 Conflict)", async () => {
      await enrollTrackedCompetitor({
        domain: "linear.app",
        userId: "user-1",
        orgId: "org-alpha",
      });

      // Attempting to track again from same workspace throws 409
      await expect(
        enrollTrackedCompetitor({
          domain: "https://www.linear.app/",
          userId: "user-1",
          orgId: "org-alpha",
        }),
      ).rejects.toThrow(/already tracking "linear.app"/i);
    });
  });

  // -------------------------------------------------------------------------
  // 3. Partial Vault (Existing Domain, New Page Type)
  // -------------------------------------------------------------------------
  describe("Partial Vault Ingestion", () => {
    it("crawls only newly requested page type when domain already exists in vault", async () => {
      let homepageCrawls = 0;
      let pricingCrawls = 0;

      const mockExecutor = async ({ pageType }: { pageType: string }) => {
        if (pageType === "homepage") homepageCrawls++;
        if (pageType === "pricing") pricingCrawls++;
        return {
          rawHtmlHash: `hash-${pageType}`,
          cleanTextHash: `hash-${pageType}`,
          screenshotUrl: `https://storage.motivecho.com/${pageType}.webp`,
        };
      };

      // 1. User A tracks only 'homepage'
      const firstEnrollment = await enrollTrackedCompetitor(
        {
          domain: "supabase.com",
          userId: "user-1",
          orgId: "org-alpha",
          requestedPageTypes: ["homepage"],
        },
        mockExecutor,
      );

      expect(firstEnrollment.isNewDomain).toBe(true);
      expect(homepageCrawls).toBe(1);
      expect(pricingCrawls).toBe(0);

      // 2. User B joins later and wants both 'homepage' AND 'pricing'
      const secondEnrollment = await enrollTrackedCompetitor(
        {
          domain: "https://supabase.com",
          userId: "user-2",
          orgId: "org-beta",
          requestedPageTypes: ["homepage", "pricing"],
        },
        mockExecutor,
      );

      // Domain already existed, so it was not a brand new domain
      expect(secondEnrollment.isNewDomain).toBe(false);
      expect(secondEnrollment.isPartialCrawl).toBe(true);
      expect(secondEnrollment.crawledPageTypes).toEqual(["pricing"]);

      // Homepage was inherited instantly without a re-crawl!
      expect(homepageCrawls).toBe(1);
      // Pricing was crawled as a new page type
      expect(pricingCrawls).toBe(1);

      // User B inherits both pages
      expect(secondEnrollment.activePages.length).toBe(2);
      expect(secondEnrollment.inheritedSnapshotsCount).toBeGreaterThanOrEqual(1);
    });
  });

  // -------------------------------------------------------------------------
  // 4. Frozen Domain Reactivation & Data Moat Retention
  // -------------------------------------------------------------------------
  describe("Frozen Domain Lifecycle & Moat Retention", () => {
    it("freezes domain when all users untrack, and reactivates with full history when added back", async () => {
      // 1. User A adds 'datadog.com'
      const added = await enrollTrackedCompetitor({
        domain: "datadog.com",
        userId: "user-1",
        orgId: "org-alpha",
        requestedPageTypes: ["homepage"],
      });

      expect(added.vaultDomain.crawlStatus).toBe("active");

      // 2. User A deletes / untracks 'datadog.com'
      const untrackResult = await untrackCompetitor(
        added.trackedCompetitor.id,
        "org-alpha",
      );

      // With 0 active trackers, domain is automatically frozen
      expect(untrackResult.success).toBe(true);
      expect(untrackResult.domainFrozen).toBe(true);

      // Verify domain status is 'frozen'
      const { crawlStatus } = await reconcileDomainCrawlFrequency(
        added.vaultDomain.id,
      );
      expect(crawlStatus).toBe("frozen");

      // 3. User B adds 'datadog.com' days later
      const reactivated = await enrollTrackedCompetitor({
        domain: "https://www.datadog.com/",
        userId: "user-2",
        orgId: "org-beta",
        requestedPageTypes: ["homepage"],
      });

      // Domain is reactivated to 'active'
      expect(reactivated.vaultDomain.crawlStatus).toBe("active");
      // User B instantly inherited the prior snapshot without a new crawl!
      expect(reactivated.inheritedSnapshotsCount).toBeGreaterThanOrEqual(1);
    });
  });

  // -------------------------------------------------------------------------
  // 5. Crawl Frequency Reconciliation
  // -------------------------------------------------------------------------
  describe("Crawl Frequency Reconciliation", () => {
    it("sets crawl frequency to maximum requested frequency across all active trackers", async () => {
      // User A (Free plan - daily) tracks domain
      const compA = await enrollTrackedCompetitor({
        domain: "github.com",
        userId: "user-1",
        orgId: "org-free",
        userTier: "free",
        requestedFrequency: "daily",
      });

      expect(compA.activePages[0].crawlFrequency).toBe("daily");

      // User B (Pro plan - hourly) tracks the same domain
      await enrollTrackedCompetitor({
        domain: "github.com",
        userId: "user-2",
        orgId: "org-pro",
        userTier: "pro",
        requestedFrequency: "hourly",
      });

      // Frequency automatically reconciled to hourly
      const { derivedFrequency } = await reconcileDomainCrawlFrequency(
        compA.vaultDomain.id,
      );
      expect(derivedFrequency).toBe("hourly");
    });
  });

  // -------------------------------------------------------------------------
  // 6. Failure Handling with Exponential Backoff
  // -------------------------------------------------------------------------
  describe("Crawl Failure Handling", () => {
    it("marks page failed without creating empty snapshots and schedules exponential retry", async () => {
      const pageId = "vpage_blocked_domain_homepage";

      // Attempt 1 fails (e.g. 403 bot challenge)
      const fail1 = await recordCrawlFailure(pageId, "403 Cloudflare Bot Block", 0);
      expect(fail1.crawlStatus).toBe("failed");
      expect(fail1.retryCount).toBe(1);
      expect(fail1.nextRetryAt).toBeDefined();
      expect(fail1.userFacingMessage).toContain("Automatic retry scheduled");

      // Attempt 2 fails
      const fail2 = await recordCrawlFailure(pageId, "Timeout 30s", 1);
      expect(fail2.retryCount).toBe(2);
      expect(new Date(fail2.nextRetryAt!).getTime()).toBeGreaterThan(
        new Date(fail1.nextRetryAt!).getTime(),
      );

      // Attempt 4 exceeds max retries
      const fail4 = await recordCrawlFailure(pageId, "DNS NXDOMAIN", 3);
      expect(fail4.userFacingMessage).toContain("Flagged for inspection");
    });
  });

  // -------------------------------------------------------------------------
  // 7. Access Control: Shared Snapshots vs Private User Outputs
  // -------------------------------------------------------------------------
  describe("Access Control & Privacy Separation", () => {
    it("allows shared snapshot access to all active trackers, but keeps AI counter-scripts private", async () => {
      // 1. Seed domain with User A
      const enrollA = await enrollTrackedCompetitor({
        domain: "hubspot.com",
        userId: "user-a",
        orgId: "org-a",
      });

      // 2. User B also tracks the same domain
      const enrollB = await enrollTrackedCompetitor({
        domain: "hubspot.com",
        userId: "user-b",
        orgId: "org-b",
      });

      const pageId = enrollA.activePages[0].id;

      // Both users can read the shared snapshot screenshot
      const snapshotsA = await getSharedVaultSnapshots(pageId, "org-a", "pro");
      const snapshotsB = await getSharedVaultSnapshots(pageId, "org-b", "pro");

      expect(snapshotsA.length).toBeGreaterThanOrEqual(1);
      expect(snapshotsB.length).toBeGreaterThanOrEqual(1);
      expect(snapshotsA[0].screenshotUrl).toBe(snapshotsB[0].screenshotUrl);

      const snapshotId = snapshotsA[0].id;

      // 3. User A generates private strategic battlecard & sales counter-script
      await saveUserSnapshotAnalysis({
        userId: "user-a",
        orgId: "org-a",
        vaultSnapshotId: snapshotId,
        vaultDomainId: enrollA.vaultDomain.id,
        aiExplanation: "HubSpot increased Starter plan price",
        whyItMatters: "High margin expansion pressure",
        competitiveImplication: "Aggressively target their mid-tier customers",
        recommendedAction: "Launch price-lock campaign",
        threatScore: 85,
        salesCounterScript: "Mention our grandfathered pricing vs HubSpot 40% hike",
        counterMove: "Offer free migration",
        personalNotes: "Internal note: Q3 battlecard revision",
      });

      // User A can read their own private analysis
      const analysisA = await getUserSnapshotAnalysis(snapshotId, "org-a", "user-a");
      expect(analysisA).toBeDefined();
      expect(analysisA?.salesCounterScript).toBe(
        "Mention our grandfathered pricing vs HubSpot 40% hike",
      );
      expect(analysisA?.personalNotes).toBe("Internal note: Q3 battlecard revision");

      // 4. CRITICAL PRIVACY TEST: User B querying the exact same shared snapshot CANNOT see User A's private analysis
      const analysisB = await getUserSnapshotAnalysis(snapshotId, "org-b", "user-b");
      expect(analysisB).toBeNull();
    });

    it("enforces plan-tier history window limits on shared snapshots for free users", async () => {
      const pageId = "vpage_tier_gating_test_homepage";
      const { memoryVaultSnapshots } = await import("./vault-domain");

      // Seed 4 snapshots
      memoryVaultSnapshots.set(pageId, [
        {
          id: "snap-1",
          vaultPageId: pageId,
          timestamp: new Date().toISOString(),
          rawHtmlHash: "h1",
          cleanTextHash: "h1",
          screenshotUrl: "https://img.com/1.png",
          httpStatus: 200,
          executionDurationMs: 500,
          createdAt: new Date().toISOString(),
        },
        {
          id: "snap-2",
          vaultPageId: pageId,
          timestamp: new Date(Date.now() - 86400000).toISOString(),
          rawHtmlHash: "h2",
          cleanTextHash: "h2",
          screenshotUrl: "https://img.com/2.png",
          httpStatus: 200,
          executionDurationMs: 500,
          createdAt: new Date().toISOString(),
        },
        {
          id: "snap-3",
          vaultPageId: pageId,
          timestamp: new Date(Date.now() - 172800000).toISOString(),
          rawHtmlHash: "h3",
          cleanTextHash: "h3",
          screenshotUrl: "https://img.com/3.png",
          httpStatus: 200,
          executionDurationMs: 500,
          createdAt: new Date().toISOString(),
        },
        {
          id: "snap-4",
          vaultPageId: pageId,
          timestamp: new Date(Date.now() - 259200000).toISOString(),
          rawHtmlHash: "h4",
          cleanTextHash: "h4",
          screenshotUrl: "https://img.com/4.png",
          httpStatus: 200,
          executionDurationMs: 500,
          createdAt: new Date().toISOString(),
        },
      ]);

      // Free tier: capped to 2 snapshots
      const freeSnaps = await getSharedVaultSnapshots(pageId, "org-free", "free");
      expect(freeSnaps.length).toBe(2);

      // Pro tier: full history
      const proSnaps = await getSharedVaultSnapshots(pageId, "org-pro", "pro");
      expect(proSnaps.length).toBe(4);
    });
  });

  // -------------------------------------------------------------------------
  // 8. Abuse & Cost Controls: Rate Limiting
  // -------------------------------------------------------------------------
  describe("Abuse & Cost Controls", () => {
    it("rate limits new domain creation for free tier but allows attaching to existing vault domains", () => {
      const freeOrg = "org-free-budget-test";

      // Free user creates up to the limit of brand new domains
      for (let i = 0; i < NEW_DOMAIN_FREE_LIMIT_PER_DAY; i++) {
        const check = checkNewDomainRateLimit(freeOrg, "free");
        expect(check.allowed).toBe(true);
      }

      // Next new domain crawl attempt is blocked
      const blockedCheck = checkNewDomainRateLimit(freeOrg, "free");
      expect(blockedCheck.allowed).toBe(false);
      expect(blockedCheck.error).toContain("New domain crawl limit reached");

      // Pro user is NOT rate limited
      const proCheck = checkNewDomainRateLimit("org-pro-user", "pro");
      expect(proCheck.allowed).toBe(true);
    });
  });
});
