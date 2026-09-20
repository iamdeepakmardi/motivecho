import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { GET as getJobs } from "./jobs/route";
import { POST as postCallback } from "./callback/route";
import { POST as postSyncSitemaps } from "./sync-sitemaps/route";
import { prisma } from "@/lib/prisma";
import { getActivePagesForCrawling } from "@/lib/services/pages";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    domain: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    snapshot: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: "snap-1" }),
    },
    page: {
      findUnique: vi.fn().mockResolvedValue({ id: "page-1" }),
      update: vi.fn().mockResolvedValue({}),
    },
    trackedDomain: {
      findMany: vi.fn().mockResolvedValue([]),
    },
  },
}));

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

      const req = new Request("http://localhost:3000/api/internal/crawler/jobs", {
        headers: { Authorization: "Bearer any-token-or-empty" },
      });

      const res = await getJobs(req);
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error).toBe("Unauthorized");
    });

    it("returns 401 when Authorization header is missing", async () => {
      process.env.INTERNAL_API_SECRET = "super-secret-internal-key";

      const req = new Request("http://localhost:3000/api/internal/crawler/jobs");
      const res = await getJobs(req);
      expect(res.status).toBe(401);
    });

    it("returns 401 when Bearer token is incorrect", async () => {
      process.env.INTERNAL_API_SECRET = "super-secret-internal-key";

      const req = new Request("http://localhost:3000/api/internal/crawler/jobs", {
        headers: { Authorization: "Bearer wrong-secret" },
      });
      const res = await getJobs(req);
      expect(res.status).toBe(401);
    });

    it("returns 200 when Bearer token matches INTERNAL_API_SECRET", async () => {
      process.env.INTERNAL_API_SECRET = "super-secret-internal-key";

      const req = new Request("http://localhost:3000/api/internal/crawler/jobs", {
        headers: { Authorization: "Bearer super-secret-internal-key" },
      });
      const res = await getJobs(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json).toHaveProperty("jobs");
    });
  });

  describe("POST /api/internal/crawler/callback", () => {
    it("fails closed (returns 401) when INTERNAL_API_SECRET is unset in environment", async () => {
      delete process.env.INTERNAL_API_SECRET;

      const req = new Request("http://localhost:3000/api/internal/crawler/callback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer random-token",
        },
        body: JSON.stringify({ domainId: "d1", url: "https://stripe.com", sha256Hash: "abc" }),
      });

      const res = await postCallback(req);
      expect(res.status).toBe(401);
    });

    it("returns 401 when token does not match INTERNAL_API_SECRET", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      const req = new Request("http://localhost:3000/api/internal/crawler/callback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer invalid-secret",
        },
        body: JSON.stringify({ domainId: "d1", url: "https://stripe.com", sha256Hash: "abc" }),
      });

      const res = await postCallback(req);
      expect(res.status).toBe(401);
    });
  });

  describe("POST /api/internal/crawler/sync-sitemaps", () => {
    it("fails closed (returns 401) when INTERNAL_API_SECRET is unset in environment", async () => {
      delete process.env.INTERNAL_API_SECRET;

      const req = new Request("http://localhost:3000/api/internal/crawler/sync-sitemaps", {
        method: "POST",
        headers: { Authorization: "Bearer random-token" },
      });

      const res = await postSyncSitemaps(req);
      expect(res.status).toBe(401);
    });

    it("returns 401 when token is incorrect", async () => {
      process.env.INTERNAL_API_SECRET = "valid-secret";

      const req = new Request("http://localhost:3000/api/internal/crawler/sync-sitemaps", {
        method: "POST",
        headers: { Authorization: "Bearer bad-token" },
      });

      const res = await postSyncSitemaps(req);
      expect(res.status).toBe(401);
    });
  });
});
