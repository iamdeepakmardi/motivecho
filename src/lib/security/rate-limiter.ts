import { NextResponse } from "next/server";

interface RateLimitRecord {
  tokens: number;
  lastReset: number;
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitRecord>();

/** Clean up stale entries every 5 minutes */
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of rateLimitStore.entries()) {
      if (now - record.lastReset > 60 * 60 * 1000) {
        rateLimitStore.delete(key);
      }
    }
  }, 5 * 60 * 1000);
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number; // Unix timestamp ms
}

/**
 * Sliding window rate limit check
 *
 * @param key Unique key (e.g. IP, userId, or orgId)
 * @param limit Maximum requests allowed in window
 * @param windowMs Window duration in milliseconds (default: 60s)
 */
export function checkRateLimit(
  key: string,
  limit: number = 60,
  windowMs: number = 60 * 1000,
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;

  let record = rateLimitStore.get(key);
  if (!record) {
    record = {
      tokens: limit - 1,
      lastReset: now,
      timestamps: [now],
    };
    rateLimitStore.set(key, record);
    return {
      success: true,
      limit,
      remaining: limit - 1,
      reset: now + windowMs,
    };
  }

  // Filter timestamps within current sliding window
  record.timestamps = record.timestamps.filter((ts) => ts > windowStart);

  if (record.timestamps.length >= limit) {
    const oldestTimestamp = record.timestamps[0] || now;
    const resetTime = oldestTimestamp + windowMs;
    return {
      success: false,
      limit,
      remaining: 0,
      reset: resetTime,
    };
  }

  record.timestamps.push(now);
  record.lastReset = now;
  record.tokens = limit - record.timestamps.length;

  return {
    success: true,
    limit,
    remaining: record.tokens,
    reset: now + windowMs,
  };
}

/** Extract client IP from Request headers */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  const cfConnectingIp = request.headers.get("cf-connecting-ip");
  if (cfConnectingIp) {
    return cfConnectingIp.trim();
  }
  return "127.0.0.1";
}

/** Helper to enforce rate limiting and generate standard 429 response */
export function enforceRateLimit(
  request: Request,
  options: {
    limit: number;
    windowMs: number;
    keyPrefix?: string;
    customKey?: string;
  },
): { limited: boolean; response?: NextResponse } {
  const clientKey =
    options.customKey ||
    `${options.keyPrefix || "rl"}:${getClientIp(request)}`;

  const result = checkRateLimit(clientKey, options.limit, options.windowMs);

  if (!result.success) {
    const retryAfter = Math.ceil((result.reset - Date.now()) / 1000);
    const response = NextResponse.json(
      {
        success: false,
        error: "Too many requests. Please slow down and try again.",
        retryAfter,
      },
      { status: 429 },
    );

    response.headers.set("X-RateLimit-Limit", String(result.limit));
    response.headers.set("X-RateLimit-Remaining", "0");
    response.headers.set("X-RateLimit-Reset", String(Math.ceil(result.reset / 1000)));
    response.headers.set("Retry-After", String(Math.max(1, retryAfter)));

    return { limited: true, response };
  }

  return { limited: false };
}
