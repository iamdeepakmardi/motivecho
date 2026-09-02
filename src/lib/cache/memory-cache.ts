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
  var _inFlightPromises: Map<string, Promise<any>> | undefined;
}

const cache: Map<string, CacheEntry<any>> =
  globalThis._memoryCache ?? new Map();
globalThis._memoryCache = cache;

const inFlightPromises: Map<string, Promise<any>> =
  globalThis._inFlightPromises ?? new Map();
globalThis._inFlightPromises = inFlightPromises;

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

    // Deduplicate concurrent in-flight requests for the same key
    if (inFlightPromises.has(key)) {
      return inFlightPromises.get(key) as Promise<T>;
    }

    const promise = (async () => {
      try {
        const result = await fetchFn();
        MemoryCache.set(key, result, ttlSeconds, tags);
        return result;
      } finally {
        inFlightPromises.delete(key);
      }
    })();

    inFlightPromises.set(key, promise);
    return promise;
  },
};
