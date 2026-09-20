import { describe, it, expect, vi } from "vitest";

vi.mock("@cloudflare/puppeteer", () => ({
  default: {
    launch: vi.fn(),
  },
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(),
}));

import worker from "../../../../../workers/crawler/src/index";

describe("Cloudflare Crawler Worker Auth (Fail-Closed Security)", () => {
  const dummyCtx = {
    waitUntil: vi.fn(),
    passThroughOnException: vi.fn(),
  } as any;

  describe("POST /crawl", () => {
    it("fails closed (returns 401) when INTERNAL_API_SECRET is unset in worker env", async () => {
      const env = {} as any; // No INTERNAL_API_SECRET
      const req = new Request("https://worker.internal/crawl", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer any-token-or-empty",
        },
        body: JSON.stringify({ jobId: "j1", url: "https://stripe.com" }),
      });

      const res = await worker.fetch(req, env, dummyCtx);
      expect(res.status).toBe(401);

      const json = await res.json();
      expect(json.error).toBe("Unauthorized");
    });

    it("returns 401 when Authorization header is missing", async () => {
      const env = { INTERNAL_API_SECRET: "worker-secret-123" } as any;
      const req = new Request("https://worker.internal/crawl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: "j1", url: "https://stripe.com" }),
      });

      const res = await worker.fetch(req, env, dummyCtx);
      expect(res.status).toBe(401);
    });

    it("returns 401 when Bearer token does not match INTERNAL_API_SECRET", async () => {
      const env = { INTERNAL_API_SECRET: "worker-secret-123" } as any;
      const req = new Request("https://worker.internal/crawl", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer wrong-token",
        },
        body: JSON.stringify({ jobId: "j1", url: "https://stripe.com" }),
      });

      const res = await worker.fetch(req, env, dummyCtx);
      expect(res.status).toBe(401);
    });

    it("accepts crawl job when Bearer token matches INTERNAL_API_SECRET", async () => {
      const mockQueue = { send: vi.fn().mockResolvedValue(undefined) };
      const env = {
        INTERNAL_API_SECRET: "worker-secret-123",
        CRAWL_QUEUE: mockQueue,
      } as any;

      const req = new Request("https://worker.internal/crawl", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer worker-secret-123",
        },
        body: JSON.stringify({ jobId: "j1", url: "https://stripe.com" }),
      });

      const res = await worker.fetch(req, env, dummyCtx);
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.status).toBe("queued");
      expect(json.jobId).toBe("j1");
    });
  });

  describe("POST /screenshot", () => {
    it("fails closed (returns 401) when INTERNAL_API_SECRET is unset in worker env", async () => {
      const env = {} as any; // No INTERNAL_API_SECRET
      const req = new Request("https://worker.internal/screenshot", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer any-token",
        },
        body: JSON.stringify({ targetUrl: "https://stripe.com" }),
      });

      const res = await worker.fetch(req, env, dummyCtx);
      expect(res.status).toBe(401);

      const json = await res.json();
      expect(json.error).toBe("Unauthorized");
    });

    it("returns 401 when Authorization header is missing on /screenshot", async () => {
      const env = { INTERNAL_API_SECRET: "worker-secret-123" } as any;
      const req = new Request("https://worker.internal/screenshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUrl: "https://stripe.com" }),
      });

      const res = await worker.fetch(req, env, dummyCtx);
      expect(res.status).toBe(401);
    });

    it("returns 401 when Bearer token does not match on /screenshot", async () => {
      const env = { INTERNAL_API_SECRET: "worker-secret-123" } as any;
      const req = new Request("https://worker.internal/screenshot", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer invalid-token",
        },
        body: JSON.stringify({ targetUrl: "https://stripe.com" }),
      });

      const res = await worker.fetch(req, env, dummyCtx);
      expect(res.status).toBe(401);
    });
  });
});
