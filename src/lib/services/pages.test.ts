import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  promoteVaultPageToMonitored,
  demoteMonitoredPageToVault,
  getActivePagesForCrawling,
} from "./pages";
import { prisma } from "@/lib/prisma";
import { MAX_SURFACES_PER_COMPETITOR } from "@/lib/constants/quotas";

// Mock global fetch for crawler dispatch
global.fetch = vi.fn().mockResolvedValue({
  ok: true,
  json: () => Promise.resolve({ success: true }),
} as any);

vi.mock("@/lib/prisma", () => ({
  prisma: {
    page: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    trackedDomain: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    domain: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

describe("Pages Service — Quotas, Priority Crawling & Vault Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("promoteVaultPageToMonitored (Quota Enforcement)", () => {
    it("rejects promotion if competitor has reached the 10-surface quota", async () => {
      // Setup page belonging to tracked competitor
      vi.mocked(prisma.page.findUnique).mockResolvedValue({
        id: "page-new",
        domainId: "domain-1",
        url: "https://linear.app/integrations",
        pageType: "features",
        isDiscovered: true,
        domain: {
          id: "domain-1",
          canonicalDomain: "linear.app",
          name: "Linear",
          trackedBy: [{ userId: "user-1" }],
        },
      } as any);

      // Competitor already has 10 active surfaces (limit is 10)
      vi.mocked(prisma.page.count).mockResolvedValue(
        MAX_SURFACES_PER_COMPETITOR,
      );

      await expect(
        promoteVaultPageToMonitored("page-new", "user-1"),
      ).rejects.toThrow(
        `Surface quota reached (10/${MAX_SURFACES_PER_COMPETITOR}). You cannot monitor more than ${MAX_SURFACES_PER_COMPETITOR} active surfaces for this competitor.`,
      );

      // Verify update was never called
      expect(prisma.page.update).not.toHaveBeenCalled();
    });

    it("successfully promotes page when under quota and triggers immediate crawl", async () => {
      vi.mocked(prisma.page.findUnique).mockResolvedValue({
        id: "page-pricing",
        domainId: "domain-1",
        url: "https://linear.app/pricing",
        pageType: "pricing",
        isDiscovered: true,
        domain: {
          id: "domain-1",
          canonicalDomain: "linear.app",
          name: "Linear",
          trackedBy: [{ userId: "user-1" }],
        },
      } as any);

      // 4 active surfaces currently monitored
      vi.mocked(prisma.page.count).mockResolvedValue(4);

      vi.mocked(prisma.page.update).mockResolvedValue({
        id: "page-pricing",
        domainId: "domain-1",
        url: "https://linear.app/pricing",
        pageType: "pricing",
        isDiscovered: false,
        crawlFrequency: 60,
        lastCrawlStatus: "idle",
      } as any);

      const result = await promoteVaultPageToMonitored(
        "page-pricing",
        "user-1",
      );

      expect(result.success).toBe(true);
      expect(result.activeCount).toBe(5);
      expect(prisma.page.update).toHaveBeenCalledWith({
        where: { id: "page-pricing" },
        data: {
          isDiscovered: false,
          crawlFrequency: 60,
          lastCrawlStatus: "idle",
        },
      });
    });

    it("assigns 6-hourly frequency (360 min) when promoting secondary surfaces like features", async () => {
      vi.mocked(prisma.page.findUnique).mockResolvedValue({
        id: "page-features",
        domainId: "domain-1",
        url: "https://linear.app/features",
        pageType: "features",
        isDiscovered: true,
        domain: {
          id: "domain-1",
          canonicalDomain: "linear.app",
          name: "Linear",
          trackedBy: [{ userId: "user-1" }],
        },
      } as any);

      vi.mocked(prisma.page.count).mockResolvedValue(2);

      vi.mocked(prisma.page.update).mockResolvedValue({
        id: "page-features",
        domainId: "domain-1",
        url: "https://linear.app/features",
        pageType: "features",
        isDiscovered: false,
        crawlFrequency: 360,
        lastCrawlStatus: "idle",
      } as any);

      const result = await promoteVaultPageToMonitored(
        "page-features",
        "user-1",
      );

      expect(result.success).toBe(true);
      expect(prisma.page.update).toHaveBeenCalledWith({
        where: { id: "page-features" },
        data: {
          isDiscovered: false,
          crawlFrequency: 360,
          lastCrawlStatus: "idle",
        },
      });
    });

    it("rejects promotion if user does not track the domain", async () => {
      vi.mocked(prisma.page.findUnique).mockResolvedValue({
        id: "page-orphan",
        domainId: "domain-99",
        url: "https://other.com/pricing",
        pageType: "pricing",
        isDiscovered: true,
        domain: {
          id: "domain-99",
          canonicalDomain: "other.com",
          name: "Other",
          trackedBy: [], // Not tracked by user
        },
      } as any);

      await expect(
        promoteVaultPageToMonitored("page-orphan", "user-1"),
      ).rejects.toThrow(
        "You must track this competitor to monitor its surfaces",
      );
    });
  });

  describe("demoteMonitoredPageToVault (Preserves History)", () => {
    it("demotes active page to Vault catalog and retains historical snapshots", async () => {
      vi.mocked(prisma.page.findUnique).mockResolvedValue({
        id: "page-features",
        domainId: "domain-1",
        url: "https://linear.app/features",
        pageType: "features",
        isDiscovered: false,
        domain: {
          id: "domain-1",
          canonicalDomain: "linear.app",
          name: "Linear",
          trackedBy: [{ userId: "user-1" }],
        },
      } as any);

      vi.mocked(prisma.page.update).mockResolvedValue({
        id: "page-features",
        domainId: "domain-1",
        url: "https://linear.app/features",
        pageType: "features",
        isDiscovered: true,
        crawlFrequency: 1440,
        lastCrawlStatus: "idle",
      } as any);

      const result = await demoteMonitoredPageToVault(
        "page-features",
        "user-1",
      );

      expect(result.success).toBe(true);
      expect(prisma.page.update).toHaveBeenCalledWith({
        where: { id: "page-features" },
        data: {
          isDiscovered: true,
          crawlFrequency: 1440,
          lastCrawlStatus: "idle",
        },
      });
      expect(result.message).toContain(
        "Historical snapshots remain safely stored in the Vault",
      );
    });
  });

  describe("getActivePagesForCrawling (Priority-Driven Scheduling)", () => {
    it("strictly prioritizes commercial pages (pricing, changelog_hub) over leaves (changelog_leaf) under per-domain cap", async () => {
      // Simulate 12 active pages: 1 pricing, 1 changelog_hub, 1 homepage, 9 changelog_leaf pages
      // Per-domain cap is 10.
      const mockDomain = {
        id: "domain-linear",
        canonicalDomain: "linear.app",
        name: "Linear",
        trackedBy: [{ relevancePrompt: "AI roadmap tracking" }],
      };

      const mockPages = [
        // Lower priority leaf pages listed first
        ...Array.from({ length: 9 }, (_, i) => ({
          id: `leaf-${i}`,
          domainId: "domain-linear",
          url: `https://linear.app/changelog/2024-0${i + 1}-update`,
          pageType: "changelog_leaf",
          crawlFrequency: 60,
          isDiscovered: false,
          lastCrawledAt: new Date(Date.now() - 7200000), // 2h ago -> due
          snapshots: [],
          domain: mockDomain,
        })),
        // High priority commercial pages listed at the end
        {
          id: "page-pricing",
          domainId: "domain-linear",
          url: "https://linear.app/pricing",
          pageType: "pricing", // priority 98
          crawlFrequency: 60,
          isDiscovered: false,
          lastCrawledAt: new Date(Date.now() - 7200000), // 2h ago -> due
          snapshots: [],
          domain: mockDomain,
        },
        {
          id: "page-changelog-hub",
          domainId: "domain-linear",
          url: "https://linear.app/changelog",
          pageType: "changelog_hub", // priority 95
          crawlFrequency: 60,
          isDiscovered: false,
          lastCrawledAt: new Date(Date.now() - 7200000), // 2h ago -> due
          snapshots: [],
          domain: mockDomain,
        },
        {
          id: "page-homepage",
          domainId: "domain-linear",
          url: "https://linear.app",
          pageType: "homepage", // priority 90
          crawlFrequency: 60,
          isDiscovered: false,
          lastCrawledAt: new Date(Date.now() - 7200000), // 2h ago -> due
          snapshots: [],
          domain: mockDomain,
        },
      ];

      vi.mocked(prisma.page.findMany).mockResolvedValue(mockPages as any);

      const jobs = await getActivePagesForCrawling({
        maxPerDomain: 10,
        batchLimit: 50,
      });

      // Only 10 jobs selected for the domain
      expect(jobs.length).toBe(10);

      // First 3 jobs MUST be pricing (98), changelog_hub (95), and homepage (90)
      expect(jobs[0].pageType).toBe("pricing");
      expect(jobs[0].url).toBe("https://linear.app/pricing");

      expect(jobs[1].pageType).toBe("changelog_hub");
      expect(jobs[1].url).toBe("https://linear.app/changelog");

      expect(jobs[2].pageType).toBe("homepage");
      expect(jobs[2].url).toBe("https://linear.app");

      // The remaining 7 slots can be leaf pages
      const leafJobs = jobs.filter((j) => j.pageType === "changelog_leaf");
      expect(leafJobs.length).toBe(7);
      // 2 leaf pages were dropped by the 10-job cap; pricing and changelog_hub were NEVER starved
    });

    it("prioritizes un-crawled pages (null lastCrawledAt) before previously crawled pages", async () => {
      const mockDomain = {
        id: "domain-stripe",
        canonicalDomain: "stripe.com",
        name: "Stripe",
        trackedBy: [],
      };

      const mockPages = [
        {
          id: "p1",
          domainId: "domain-stripe",
          url: "https://stripe.com/pricing",
          pageType: "pricing",
          crawlFrequency: 60,
          isDiscovered: false,
          lastCrawledAt: new Date(Date.now() - 7200000), // 2h ago (previously crawled & due)
          snapshots: [],
          domain: mockDomain,
        },
        {
          id: "p2",
          domainId: "domain-stripe",
          url: "https://stripe.com/enterprise-pricing",
          pageType: "pricing",
          crawlFrequency: 60,
          isDiscovered: false,
          lastCrawledAt: null, // brand new, never crawled
          snapshots: [],
          domain: mockDomain,
        },
      ];

      vi.mocked(prisma.page.findMany).mockResolvedValue(mockPages as any);

      const jobs = await getActivePagesForCrawling({
        maxPerDomain: 10,
        batchLimit: 50,
      });

      expect(jobs.length).toBe(2);
      // Brand new page (null lastCrawledAt) comes first when pageType priority is tied
      expect(jobs[0].url).toBe("https://stripe.com/enterprise-pricing");
      expect(jobs[1].url).toBe("https://stripe.com/pricing");
    });

    it("applies 7-day backoff to pages with auth_required or not_found status to prevent crawl budget waste", async () => {
      const mockDomain = {
        id: "domain-stripe",
        canonicalDomain: "stripe.com",
        name: "Stripe",
        trackedBy: [],
      };

      const mockPages = [
        {
          id: "p-normal",
          domainId: "domain-stripe",
          url: "https://stripe.com/pricing",
          pageType: "pricing",
          crawlFrequency: 60,
          isDiscovered: false,
          lastCrawledAt: new Date(Date.now() - 7200000), // 2 hours ago (due)
          lastCrawlStatus: "success",
          snapshots: [],
          domain: mockDomain,
        },
        {
          id: "p-auth-blocked",
          domainId: "domain-stripe",
          url: "https://stripe.com/admin-login",
          pageType: "security",
          crawlFrequency: 60,
          isDiscovered: false,
          lastCrawledAt: new Date(Date.now() - 7200000), // 2 hours ago
          lastCrawlStatus: "auth_required", // Should back off for 7 days
          snapshots: [],
          domain: mockDomain,
        },
        {
          id: "p-404-missing",
          domainId: "domain-stripe",
          url: "https://stripe.com/old-deleted-page",
          pageType: "content",
          crawlFrequency: 60,
          isDiscovered: false,
          lastCrawledAt: new Date(Date.now() - 7200000), // 2 hours ago
          lastCrawlStatus: "not_found", // Should back off for 7 days
          snapshots: [],
          domain: mockDomain,
        },
      ];

      vi.mocked(prisma.page.findMany).mockResolvedValue(mockPages as any);

      const jobs = await getActivePagesForCrawling({
        maxPerDomain: 10,
        batchLimit: 50,
      });

      // Only the normal pricing page should be selected; auth_required and not_found are backed off
      expect(jobs.length).toBe(1);
      expect(jobs[0].url).toBe("https://stripe.com/pricing");
    });
  });
});
