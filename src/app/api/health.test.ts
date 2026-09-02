import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { GET } from "./health/route";

describe("Health Check API Route", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("returns healthy status and detects configured redis credentials", async () => {
    process.env.SESSION_SECRET = "a".repeat(32);
    process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret-token";

    const response = await GET();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.status).toBe("healthy");
    expect(data.checks.redis).toBe("configured");
    expect(data.checks.sessionSecret).toBe("configured");
  });

  it("reports fallback-memory when redis credentials are unset", async () => {
    process.env.SESSION_SECRET = "a".repeat(32);
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    const response = await GET();
    const data = await response.json();

    expect(data.checks.redis).toBe("fallback-memory");
  });
});
