import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { GET as getJobs } from "./jobs/route";
import { POST as postCallback } from "./callback/route";
import { POST as postSyncSitemaps } from "./sync-sitemaps/route";
import { POST as postDlqAlert } from "./dlq-alert/route";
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
    },
    trackedDomain: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    change: {
      create: vi.fn().mockResolvedValue({ id: "change-1" }),
    },
    cronRunAudit: {
      create: vi.fn().mockResolvedValue({ id: "audit-1" }),
    },
    crawlMetric: {
      create: vi.fn().mockResolvedValue({ id: "metric-1" }),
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
  });
});
