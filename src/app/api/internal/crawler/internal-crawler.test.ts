import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { GET as getJobs } from "./jobs/route";
import { POST as postCallback } from "./callback/route";
import { POST as postSyncSitemaps } from "./sync-sitemaps/route";
import { POST as postDlqAlert } from "./dlq-alert/route";
import { GET as getMetrics } from "./metrics/route";
import { prisma } from "@/lib/prisma";
import { getActivePagesForCrawling } from "@/lib/services/pages";
import * as Sentry from "@sentry/nextjs";

vi.mock("@sentry/nextjs", () => ({
  captureMessage: vi.fn(),
  captureException: vi.fn(),
}));

vi.mock("@/lib/prisma", () => {
  const mockPrisma: any = {
    domain: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ id: "d1", canonicalDomain: "stripe.com" }),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    snapshot: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi
        .fn()
        .mockImplementation(({ data }: any) =>
          Promise.resolve({ id: "snap-1", ...data }),
        ),
    },
    page: {
      findUnique: vi
        .fn()
        .mockImplementation(({ where }: any) =>
          Promise.resolve({ id: where?.id || "page-1", domainId: "d1" }),
        ),
      create: vi.fn().mockResolvedValue({ id: "page-1" }),
      update: vi.fn().mockResolvedValue({}),
      count: vi.fn().mockResolvedValue(10),
    },
    trackedDomain: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    trackedPage: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    change: {
      create: vi
        .fn()
        .mockImplementation(({ data }: any) =>
          Promise.resolve({ id: "change-1", ...data }),
        ),
    },
    userAnalysis: {
      upsert: vi.fn().mockResolvedValue({}),
    },
    cronRunAudit: {
      create: vi.fn().mockResolvedValue({ id: "audit-1" }),
      findMany: vi.fn().mockResolvedValue([]),
    },
    crawlMetric: {
      create: vi.fn().mockResolvedValue({ id: "metric-1" }),
      findMany: vi.fn().mockResolvedValue([]),
    },
  };
  mockPrisma.$transaction = vi
    .fn()
    .mockImplementation((fn: any) =>
      typeof fn === "function" ? fn(mockPrisma) : Promise.all(fn),
    );
  return { prisma: mockPrisma };
});

vi.mock("@/lib/services/pages", () => ({
  getActivePagesForCrawling: vi.fn().mockResolvedValue([]),
}));

describe("Internal Crawler API Auth (Fail-Closed Security)", () => {
  const originalEnvSecret = process.env.INTERNAL_API_SECRET;

  afterEach(() => {
    process.env.INTERNAL_API_SECRET = originalEnvSecret;
    vi.clearAllMocks();
  });

  describe("GET /api/internal/crawler/jobs", () => {
    it("fails closed (returns 401) when INTERNAL_API_SECRET is unset in environment", async () => {
      delete process.env.INTERNAL_API_SECRET;

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/jobs",
        {
          headers: { Authorization: "Bearer any-token-or-empty" },
        },
      );

      const res = await getJobs(req);
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error).toBe("Unauthorized");
    });

    it("returns 401 when Authorization header is missing", async () => {
      process.env.INTERNAL_API_SECRET = "super-secret-internal-key";

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/jobs",
      );
      const res = await getJobs(req);
      expect(res.status).toBe(401);
    });

    it("returns 401 when Bearer token is incorrect", async () => {
      process.env.INTERNAL_API_SECRET = "super-secret-internal-key";

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/jobs",
        {
          headers: { Authorization: "Bearer wrong-secret" },
        },
      );
      const res = await getJobs(req);
      expect(res.status).toBe(401);
    });

    it("returns 200 when Bearer token matches INTERNAL_API_SECRET", async () => {
      process.env.INTERNAL_API_SECRET = "super-secret-internal-key";

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/jobs",
        {
          headers: { Authorization: "Bearer super-secret-internal-key" },
        },
      );
      const res = await getJobs(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json).toHaveProperty("jobs");
    });
  });

  describe("POST /api/internal/crawler/callback", () => {
    it("fails closed (returns 401) when INTERNAL_API_SECRET is unset in environment", async () => {
      delete process.env.INTERNAL_API_SECRET;

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/callback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer random-token",
          },
          body: JSON.stringify({
            domainId: "d1",
            url: "https://stripe.com",
            sha256Hash: "abc",
          }),
        },
      );

      const res = await postCallback(req);
      expect(res.status).toBe(401);
    });

    it("returns 401 when token does not match INTERNAL_API_SECRET", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/callback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer invalid-secret",
          },
          body: JSON.stringify({
            domainId: "d1",
            url: "https://stripe.com",
            sha256Hash: "abc",
          }),
        },
      );

      const res = await postCallback(req);
      expect(res.status).toBe(401);
    });

    it("handles HTTP 404 by marking page not_found and suppressing changes", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/callback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer valid-secret",
          },
          body: JSON.stringify({
            domainId: "d1",
            pageId: "p-404",
            url: "https://stripe.com/missing-page",
            sha256Hash: "abc404",
            httpStatus: 404,
            hasMeaningfulChange: true,
          }),
        },
      );

      const res = await postCallback(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.lastCrawlStatus).toBe("not_found");

      expect(prisma.page.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "p-404" },
          data: expect.objectContaining({
            lastCrawlStatus: "not_found",
          }),
        }),
      );
    });

    it("handles HTTP 403 / auth required by marking page auth_required", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/callback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer valid-secret",
          },
          body: JSON.stringify({
            domainId: "d1",
            pageId: "p-403",
            url: "https://stripe.com/dashboard/private",
            sha256Hash: "abc403",
            httpStatus: 403,
            hasMeaningfulChange: true,
          }),
        },
      );

      const res = await postCallback(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.lastCrawlStatus).toBe("auth_required");

      expect(prisma.page.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "p-403" },
          data: expect.objectContaining({
            lastCrawlStatus: "auth_required",
          }),
        }),
      );
    });

    it("records valid baseline snapshot with screenshotUrl", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/callback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer valid-secret",
          },
          body: JSON.stringify({
            domainId: "d1",
            pageId: "p-1",
            canonicalDomain: "stripe.com",
            url: "https://stripe.com/pricing",
            pageType: "pricing",
            sha256Hash: "hash-valid-123",
            httpStatus: 200,
            screenshotUrl:
              "https://storage.supabase.co/screenshots/stripe.com/pricing.jpg",
          }),
        },
      );

      const res = await postCallback(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.isBaseline).toBe(true);

      expect(prisma.snapshot.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            screenshotUrl:
              "https://storage.supabase.co/screenshots/stripe.com/pricing.jpg",
            httpStatus: 200,
          }),
        }),
      );
    });

    it("preserves previous baseline hash when change is suppressed by visual confirmation gate", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      (prisma.snapshot.findFirst as any).mockResolvedValueOnce({
        id: "prev-snap-1",
        sha256Hash: "old-baseline-hash-111",
        createdAt: new Date(Date.now() - 3600 * 1000),
      });

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/callback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer valid-secret",
          },
          body: JSON.stringify({
            domainId: "d1",
            pageId: "p-1",
            canonicalDomain: "stripe.com",
            url: "https://stripe.com/pricing",
            pageType: "pricing",
            sha256Hash: "new-suppressed-hash-222",
            httpStatus: 200,
            hasMeaningfulChange: true,
            diff: { isHighIntent: false },
            visualDiff: {
              visualDiffPercentage: 0.2,
              isVisuallyChanged: false,
            },
          }),
        },
      );

      const res = await postCallback(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.isSuppressedVisualDiff).toBe(true);

      // Verify that page.lastSha256 was NOT updated to new hash, but preserved the previous hash, and saved suppressedSha256!
      expect(prisma.page.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "p-1" },
          data: expect.objectContaining({
            lastSha256: "old-baseline-hash-111",
            suppressedSha256: "new-suppressed-hash-222",
          }),
        }),
      );
    });

    it("preserves previous baseline hash when change is suppressed by AI noise filter", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      (prisma.snapshot.findFirst as any).mockResolvedValueOnce({
        id: "prev-snap-1",
        sha256Hash: "old-baseline-hash-111",
        createdAt: new Date(Date.now() - 3600 * 1000),
      });

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/callback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer valid-secret",
          },
          body: JSON.stringify({
            domainId: "d1",
            pageId: "p-1",
            canonicalDomain: "stripe.com",
            url: "https://stripe.com/pricing",
            pageType: "pricing",
            sha256Hash: "new-suppressed-hash-333",
            httpStatus: 200,
            hasMeaningfulChange: true,
            aiOutput: {
              isMeaningfulChange: false,
              relevanceScore: 10,
              threatScore: 5,
            },
          }),
        },
      );

      const res = await postCallback(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.isSuppressedAiNoise).toBe(true);

      // Verify that page.lastSha256 was NOT updated to new hash, but preserved the previous hash and saved memo!
      expect(prisma.page.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "p-1" },
          data: expect.objectContaining({
            lastSha256: "old-baseline-hash-111",
            suppressedSha256: "new-suppressed-hash-333",
          }),
        }),
      );
    });

    it("handles isSuppressedMemo: true idempotently without creating snapshots or changes", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      (prisma.snapshot.create as any).mockClear();
      (prisma.change.create as any).mockClear();

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/callback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer valid-secret",
          },
          body: JSON.stringify({
            domainId: "d1",
            pageId: "p-1",
            canonicalDomain: "stripe.com",
            url: "https://stripe.com/pricing",
            pageType: "pricing",
            sha256Hash: "known-suppressed-memo-hash",
            httpStatus: 200,
            hasMeaningfulChange: false,
            isSuppressedMemo: true,
          }),
        },
      );

      const res = await postCallback(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.isSuppressedMemo).toBe(true);

      // Verify no snapshot or change created
      expect(prisma.snapshot.create).not.toHaveBeenCalled();
      expect(prisma.change.create).not.toHaveBeenCalled();

      // Verify lastCrawledAt was updated
      expect(prisma.page.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "p-1" },
          data: expect.objectContaining({
            lastCrawlStatus: "success",
          }),
        }),
      );
    });

    it("allows high-intent changes (e.g. pricing edits) to pass through even if visualDiff indicates no visual change", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      (prisma.snapshot.findFirst as any).mockResolvedValueOnce({
        id: "prev-snap-1",
        sha256Hash: "old-baseline-hash-111",
        createdAt: new Date(Date.now() - 3600 * 1000),
      });

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/callback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer valid-secret",
          },
          body: JSON.stringify({
            domainId: "d1",
            pageId: "p-1",
            canonicalDomain: "stripe.com",
            url: "https://stripe.com/pricing",
            pageType: "pricing",
            sha256Hash: "new-price-hash-444",
            httpStatus: 200,
            hasMeaningfulChange: true,
            diff: {
              isHighIntent: true,
              addedLines: ["$39 / month"],
              removedLines: ["$29 / month"],
            },
            visualDiff: {
              visualDiffPercentage: 0.1, // tiny pixel delta
              isVisuallyChanged: false,
            },
          }),
        },
      );

      const res = await postCallback(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.isSuppressedVisualDiff).toBeUndefined();
      expect(json.success).toBe(true);

      // Verify Change record was created!
      expect(prisma.change.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            domainId: "d1",
            pageId: "p-1",
            addedLines: ["$39 / month"],
            removedLines: ["$29 / month"],
          }),
        }),
      );

      // Verify page.lastSha256 was updated and suppressedSha256 cleared to null
      expect(prisma.page.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "p-1" },
          data: expect.objectContaining({
            lastSha256: "new-price-hash-444",
            suppressedSha256: null,
          }),
        }),
      );
    });
  });

  describe("POST /api/internal/crawler/sync-sitemaps", () => {
    it("fails closed (returns 401) when INTERNAL_API_SECRET is unset in environment", async () => {
      delete process.env.INTERNAL_API_SECRET;

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/sync-sitemaps",
        {
          method: "POST",
          headers: { Authorization: "Bearer random-token" },
        },
      );

      const res = await postSyncSitemaps(req);
      expect(res.status).toBe(401);
    });

    it("returns 401 when token is incorrect", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/sync-sitemaps",
        {
          method: "POST",
          headers: { Authorization: "Bearer bad-token" },
        },
      );

      const res = await postSyncSitemaps(req);
      expect(res.status).toBe(401);
    });
  });

  describe("POST /api/internal/crawler/dlq-alert", () => {
    it("fails closed (returns 401) when INTERNAL_API_SECRET is unset", async () => {
      delete process.env.INTERNAL_API_SECRET;

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/dlq-alert",
        {
          method: "POST",
          headers: { Authorization: "Bearer test-token" },
          body: JSON.stringify({ source: "dlq-drain" }),
        },
      );

      const res = await postDlqAlert(req);
      expect(res.status).toBe(401);
    });

    it("returns 401 when token is invalid", async () => {
      process.env.INTERNAL_API_SECRET = "real-secret";

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/dlq-alert",
        {
          method: "POST",
          headers: { Authorization: "Bearer wrong-secret" },
          body: JSON.stringify({ source: "dlq-drain" }),
        },
      );

      const res = await postDlqAlert(req);
      expect(res.status).toBe(401);
    });

    it("returns 200 and captures Sentry warning on authorized request", async () => {
      process.env.INTERNAL_API_SECRET = "real-secret";

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/dlq-alert",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer real-secret",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            source: "dlq-drain",
            timestamp: "2026-09-25T12:00:00Z",
          }),
        },
      );

      const res = await postDlqAlert(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.status).toBe("received");
      expect(Sentry.captureMessage).toHaveBeenCalledWith(
        expect.stringContaining("dlq-drain"),
        "warning",
      );
    });

    it("marks page as idle and recovers crawling domain to active when daily quota exceeded", async () => {
      process.env.INTERNAL_API_SECRET = "real-secret";

      (prisma.domain.findUnique as any).mockResolvedValueOnce({
        id: "d1",
        crawlStatus: "crawling",
      });

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/dlq-alert",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer real-secret",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            source: "daily-browser-quota-exceeded",
            jobId: "job-123",
            pageId: "page-1",
            domainId: "d1",
            error:
              "Cloudflare Free Tier daily browser limit reached (10 min/day)",
            timestamp: "2026-09-25T12:00:00Z",
          }),
        },
      );

      const res = await postDlqAlert(req);
      expect(res.status).toBe(200);

      // Verify page was marked as idle, NOT crawl_failed
      expect(prisma.page.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "page-1" },
          data: expect.objectContaining({
            lastCrawlStatus: "idle",
          }),
        }),
      );

      // Verify domain was un-stuck from crawling to active
      expect(prisma.domain.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "d1" },
          data: expect.objectContaining({
            crawlStatus: "active",
          }),
        }),
      );
    });

    it("marks page as idle instead of crawl_failed if it already has snapshots", async () => {
      process.env.INTERNAL_API_SECRET = "real-secret";

      (prisma.page.findUnique as any).mockResolvedValueOnce({
        id: "page-with-history",
        domainId: "d1",
        snapshots: [{ id: "snap-old" }],
      });

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/dlq-alert",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer real-secret",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            source: "crawl-jobs-dlq",
            jobId: "job-456",
            pageId: "page-with-history",
            domainId: "d1",
            timestamp: "2026-09-25T12:00:00Z",
          }),
        },
      );

      const res = await postDlqAlert(req);
      expect(res.status).toBe(200);

      expect(prisma.page.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "page-with-history" },
          data: expect.objectContaining({
            lastCrawlStatus: "idle",
          }),
        }),
      );
    });
  });

  describe("GET /api/internal/crawler/metrics (Item 21)", () => {
    it("fails closed (returns 401) when Authorization is missing or invalid", async () => {
      process.env.INTERNAL_API_SECRET = "real-secret";

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/metrics",
      );
      const res = await getMetrics(req);
      expect(res.status).toBe(401);
    });

    it("returns 200 with 24h summary and cron stats on authorized request", async () => {
      process.env.INTERNAL_API_SECRET = "real-secret";

      vi.mocked(prisma.crawlMetric.findMany).mockResolvedValue([
        {
          id: "m-1",
          timestamp: new Date(),
          domainId: "d1",
          pageId: "p1",
          httpStatus: 200,
          hasChange: true,
          screenshotCaptured: true,
          isBaseline: false,
          durationMs: 1200,
          error: null,
        },
        {
          id: "m-2",
          timestamp: new Date(),
          domainId: "d1",
          pageId: "p2",
          httpStatus: 404,
          hasChange: false,
          screenshotCaptured: false,
          isBaseline: false,
          durationMs: 800,
          error: "HTTP 404",
        },
      ] as any);

      vi.mocked(prisma.cronRunAudit.findMany).mockResolvedValue([
        {
          id: "audit-1",
          triggeredAt: new Date(),
          jobCount: 15,
          stuckDomainsReset: 1,
          executionMs: 350,
          status: "success",
          error: null,
        },
      ] as any);

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/metrics",
        {
          headers: { Authorization: "Bearer real-secret" },
        },
      );

      const res = await getMetrics(req);
      expect(res.status).toBe(200);
      const json = await res.json();

      expect(json.summary.totalCrawls).toBe(2);
      expect(json.summary.totalChangesDetected).toBe(1);
      expect(json.summary.totalScreenshotsCaptured).toBe(1);
      expect(json.summary.totalErrors).toBe(1);
      expect(json.summary.averageDurationMs).toBe(1000);
      expect(json.cronStats.totalRuns).toBe(1);
      expect(json.cronStats.successfulRuns).toBe(1);
      expect(json.cronStats.totalJobsDispatched).toBe(15);
    });
  });

  describe("POST /api/internal/crawler/callback (Edge Cases & Security)", () => {
    it("rejects expired timestamp header (>300s) with 401 (Item 17)", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      const expiredTimestamp = (Date.now() - 400 * 1000).toString(); // 400s old

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/callback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer valid-secret",
            "X-Signature-Timestamp": expiredTimestamp,
          },
          body: JSON.stringify({
            domainId: "d1",
            pageId: "p1",
            url: "https://stripe.com/pricing",
            sha256Hash: "hash-expired",
          }),
        },
      );

      const res = await postCallback(req);
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error).toContain("expired or invalid");
    });

    it("coerces string AI scores to strict integers for Prisma persistence (Item 4)", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      vi.mocked(prisma.snapshot.findFirst).mockResolvedValue({
        id: "prev-snap",
        sha256Hash: "old-hash",
        createdAt: new Date(Date.now() - 3600 * 1000),
      } as any);

      vi.mocked((prisma as any).trackedPage.findMany).mockResolvedValue([
        {
          userId: "u1",
          domainId: "d1",
          user: { id: "u1", email: "u1@example.com" },
          domain: { id: "d1", name: "Stripe", canonicalDomain: "stripe.com" },
          trackedDomain: { id: "td1" },
        },
      ] as any);

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/callback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer valid-secret",
          },
          body: JSON.stringify({
            domainId: "d1",
            pageId: "p1",
            url: "https://stripe.com/pricing",
            pageType: "pricing",
            sha256Hash: "new-hash-xyz",
            httpStatus: 200,
            hasMeaningfulChange: true,
            diff: {
              addedLines: ["Enterprise tier: $999/mo"],
              removedLines: [],
              isHighIntent: true,
            },
            aiOutput: {
              title: "Stripe added Enterprise tier",
              type: "pricing",
              impact: "high",
              relevanceScore: "95", // String formatted score from LLM
              threatScore: "85", // String formatted threat score from LLM
              aiExplanation: "Added new high-tier plan",
            },
          }),
        },
      );

      const res = await postCallback(req);
      expect(res.status).toBe(200);

      // Verify relevanceScore was coerced to number 95 in Change creation
      expect(prisma.change.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            relevanceScore: 95,
          }),
        }),
      );

      // Verify threatScore was coerced to number 85 in UserAnalysis upsert
      expect(prisma.userAnalysis.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            threatScore: 85,
          }),
        }),
      );
    });

    it("rejects dynamic page creation when domain reaches ceiling of 2,000 pages (Item 18)", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      vi.mocked(prisma.domain.findUnique).mockResolvedValue({
        id: "d1",
        canonicalDomain: "stripe.com",
      } as any);

      vi.mocked(prisma.page.findUnique).mockResolvedValue(null);
      vi.mocked(prisma.page.count).mockResolvedValue(2000); // Ceiling reached

      const req = new Request(
        "http://localhost:3000/api/internal/crawler/callback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer valid-secret",
          },
          body: JSON.stringify({
            domainId: "d1",
            url: "https://stripe.com/new-discovered-page-2001",
            sha256Hash: "hash-new",
          }),
        },
      );

      const res = await postCallback(req);
      expect(res.status).toBe(429);
      const json = await res.json();
      expect(json.error).toContain("Domain page ceiling reached");
      expect(prisma.page.create).not.toHaveBeenCalled();
    });
  });
});
