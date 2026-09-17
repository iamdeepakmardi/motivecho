import { describe, it, expect, vi, afterEach } from "vitest";
import { getSessionSecret } from "@/lib/auth/secret";

describe("getSessionSecret", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.SESSION_SECRET;
    delete process.env.INTERNAL_API_SECRET;
  });

  it("returns dev fallback when SESSION_SECRET is not set in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    delete process.env.SESSION_SECRET;
    delete process.env.INTERNAL_API_SECRET;

    const secret = getSessionSecret();
    expect(secret).toContain("dev-only");
  });

  it("throws in production when SESSION_SECRET is missing", () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.SESSION_SECRET;
    delete process.env.INTERNAL_API_SECRET;

    expect(() => getSessionSecret()).toThrow("SESSION_SECRET");
  });

  it("returns configured secret when valid", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("SESSION_SECRET", "a".repeat(32));

    expect(getSessionSecret()).toBe("a".repeat(32));
  });

  it("does not use INTERNAL_API_SECRET to satisfy SESSION_SECRET in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.SESSION_SECRET;
    vi.stubEnv(
      "INTERNAL_API_SECRET",
      "super-secret-internal-crawler-token-32chars",
    );

    expect(() => getSessionSecret()).toThrow("SESSION_SECRET");
  });
});
