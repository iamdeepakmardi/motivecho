import { NextResponse } from "next/server";

interface RateLimitRecord {
  tokens: number;
  lastReset: number;
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitRecord>();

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

  // Lazy edge-safe cleanup: 1-in-50 requests prune stale entries without top-level timers
  if (Math.random() < 0.02 && rateLimitStore.size > 100) {
    const cutoff = now - 60 * 60 * 1000;
    for (const [k, r] of rateLimitStore.entries()) {
      if (r.lastReset < cutoff) {
        rateLimitStore.delete(k);
      }
    }
  }

  // Memory ceiling guard: clamp store size to 500 entries max to preserve 128MB RAM limit
  if (rateLimitStore.size > 500) {
    const oldestKey = rateLimitStore.keys().next().value;
    if (oldestKey) rateLimitStore.delete(oldestKey);
  }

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

/** Extract client IP from Request headers — prioritizing trusted Cloudflare edge header */
export function getClientIp(request: Request): string {
  const cfConnectingIp = request.headers.get("cf-connecting-ip");
  if (cfConnectingIp) {
    return cfConnectingIp.trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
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
    options.customKey || `${options.keyPrefix || "rl"}:${getClientIp(request)}`;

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
    response.headers.set(
      "X-RateLimit-Reset",
      String(Math.ceil(result.reset / 1000)),
    );
    response.headers.set("Retry-After", String(Math.max(1, retryAfter)));

    return { limited: true, response };
  }

  return { limited: false };
}

/** Async helper to enforce distributed rate limiting via Redis REST if configured, else memory */
export async function enforceDistributedRateLimit(
  request: Request,
  options: {
    limit: number;
    windowMs: number;
    keyPrefix?: string;
    customKey?: string;
  },
): Promise<{ limited: boolean; response?: NextResponse }> {
  const clientKey =
    options.customKey || `${options.keyPrefix || "rl"}:${getClientIp(request)}`;

  const result = await checkDistributedRateLimit(
    clientKey,
    options.limit,
    options.windowMs,
  );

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
    response.headers.set(
      "X-RateLimit-Reset",
      String(Math.ceil(result.reset / 1000)),
    );
    response.headers.set("Retry-After", String(Math.max(1, retryAfter)));

    return { limited: true, response };
  }

  return { limited: false };
}

/**
 * Distributed rate limit check supporting Upstash Redis REST API at edge with fallback to memory
 */
export async function checkDistributedRateLimit(
  key: string,
  limit: number = 60,
  windowMs: number = 60 * 1000,
): Promise<RateLimitResult> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (redisUrl && redisToken) {
    try {
      const redisKey = `radar:rl:${key}`;
      const res = await fetch(`${redisUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redisToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", redisKey],
          ["PEXPIRE", redisKey, windowMs, "NX"],
          ["PTTL", redisKey],
        ]),
        signal: AbortSignal.timeout(2000),
      });

      if (res.ok) {
        const results = (await res.json()) as Array<{ result: number }>;
        const currentCount = results[0]?.result || 1;
        const ttlMs = results[2]?.result > 0 ? results[2].result : windowMs;
        const now = Date.now();

        if (currentCount > limit) {
          return {
            success: false,
            limit,
            remaining: 0,
            reset: now + ttlMs,
          };
        }

        return {
          success: true,
          limit,
          remaining: Math.max(0, limit - currentCount),
          reset: now + ttlMs,
        };
      }
    } catch (err) {
      console.warn(
        "[RateLimiter] Upstash distributed call failed, using memory:",
        err,
      );
    }
  }

  return checkRateLimit(key, limit, windowMs);
}
