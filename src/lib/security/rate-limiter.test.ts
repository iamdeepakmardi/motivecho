import { describe, it, expect } from "vitest";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limiter";

describe("checkRateLimit", () => {
  it("allows requests within limit", () => {
    const key = `test-${Date.now()}`;
    const result = checkRateLimit(key, 5, 60000);
    expect(result.success).toBe(true);
    expect(result.remaining).toBe(4);
  });

  it("blocks requests over limit", () => {
    const key = `test-block-${Date.now()}`;
    for (let i = 0; i < 3; i++) {
      checkRateLimit(key, 3, 60000);
    }
    const result = checkRateLimit(key, 3, 60000);
    expect(result.success).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it("tracks separate keys independently", () => {
    const key1 = `test-a-${Date.now()}`;
    const key2 = `test-b-${Date.now()}`;

    for (let i = 0; i < 2; i++) {
      checkRateLimit(key1, 2, 60000);
    }
    const blocked = checkRateLimit(key1, 2, 60000);
    const allowed = checkRateLimit(key2, 2, 60000);

    expect(blocked.success).toBe(false);
    expect(allowed.success).toBe(true);
  });
});

describe("getClientIp", () => {
  it("prioritizes cf-connecting-ip over spoofed x-forwarded-for header", () => {
    const req = new Request("http://localhost/api/test", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 5.6.7.8",
        "cf-connecting-ip": "203.0.113.195",
      },
    });
    expect(getClientIp(req)).toBe("203.0.113.195");
  });

  it("falls back to x-real-ip if cf-connecting-ip is missing", () => {
    const req = new Request("http://localhost/api/test", {
      headers: {
        "x-real-ip": "198.51.100.42",
        "x-forwarded-for": "1.2.3.4",
      },
    });
    expect(getClientIp(req)).toBe("198.51.100.42");
  });

  it("falls back to 127.0.0.1 if no headers present", () => {
    const req = new Request("http://localhost/api/test");
    expect(getClientIp(req)).toBe("127.0.0.1");
  });
});
