/**
 * Fast in-memory TTL cache with tag-based invalidation.
 * Eliminates redundant remote database roundtrips for read-heavy API routes.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  tags: string[];
}

declare global {
  var _memoryCache: Map<string, CacheEntry<any>> | undefined;
}

const cache: Map<string, CacheEntry<any>> =
  globalThis._memoryCache ?? new Map();
globalThis._memoryCache = cache;

export const MemoryCache = {
  get<T>(key: string): T | null {
    const entry = cache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      cache.delete(key);
      return null;
    }

    return entry.value as T;
  },

  set<T>(key: string, value: T, ttlSeconds: number = 30, tags: string[] = []): void {
    // Strictly cap cache size to 300 entries max to preserve 128MB RAM limit
    if (cache.size > 300) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) cache.delete(oldestKey);
    }

    cache.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
      tags,
    });
  },

  invalidateKey(key: string): void {
    cache.delete(key);
  },

  invalidateTag(tag: string): void {
    for (const [key, entry] of cache.entries()) {
      if (entry.tags.includes(tag)) {
        cache.delete(key);
      }
    }
  },

  async getOrSet<T>(
    key: string,
    fetchFn: () => Promise<T>,
    ttlSeconds: number = 30,
    tags: string[] = [],
  ): Promise<T> {
    const cached = MemoryCache.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const result = await fetchFn();
    MemoryCache.set(key, result, ttlSeconds, tags);
    return result;
  },
};
