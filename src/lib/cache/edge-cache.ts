/**
 * Cloudflare Edge Cache API (caches.default) Utility
 *
 * Cloudflare Free Tier includes full native access to the Cache API.
 * This helper allows high-traffic read routes to be served directly from
 * Cloudflare's edge PoP in <15ms TTFB, consuming ZERO database roundtrips
 * and minimizing Worker compute.
 */

export async function getOrSetEdgeCache(
  request: Request,
  fetchFresh: () => Promise<Response>,
  ttlSeconds: number = 60,
): Promise<Response> {
  // Only GET requests can be cached by the Cache API
  if (request.method !== "GET") {
    return fetchFresh();
  }

  const url = new URL(request.url);

  // Skip edge cache if caller explicitly requests no-cache
  const cacheHeader = request.headers.get("Cache-Control");
  if (cacheHeader && (cacheHeader.includes("no-cache") || cacheHeader.includes("no-store"))) {
    return fetchFresh();
  }

  // 1. Check if Cloudflare Cache API is available
  const hasCacheApi = typeof caches !== "undefined" && typeof (caches as any).default !== "undefined";
  if (!hasCacheApi) {
    return fetchFresh();
  }

  const cache = (caches as any).default;
  const cacheKey = new Request(url.toString(), { method: "GET" });

  try {
    const cachedResponse = await cache.match(cacheKey);
    if (cachedResponse) {
      const headers = new Headers(cachedResponse.headers);
      headers.set("X-Edge-Cache", "HIT");
      return new Response(cachedResponse.body, {
        status: cachedResponse.status,
        statusText: cachedResponse.statusText,
        headers,
      });
    }
  } catch (matchErr) {
    console.warn("[Edge Cache] match error, falling back to fresh:", matchErr);
  }

  // 2. Fetch fresh response
  const freshResponse = await fetchFresh();

  // Only cache successful 200 OK responses
  if (freshResponse.status === 200) {
    try {
      const responseToCache = freshResponse.clone();
      const headers = new Headers(responseToCache.headers);
      headers.set(
        "Cache-Control",
        `public, max-age=0, s-maxage=${ttlSeconds}, stale-while-revalidate=${ttlSeconds * 4}`,
      );
      headers.set("X-Edge-Cache", "MISS");

      const responseWithHeaders = new Response(responseToCache.body, {
        status: responseToCache.status,
        statusText: responseToCache.statusText,
        headers,
      });

      // Asynchronously store in edge cache without blocking the response
      try {
        const { getCloudflareContext } = require("@opennextjs/cloudflare");
        const cf = getCloudflareContext();
        if (cf?.ctx?.waitUntil) {
          cf.ctx.waitUntil(cache.put(cacheKey, responseWithHeaders.clone()));
        } else {
          void cache.put(cacheKey, responseWithHeaders.clone());
        }
      } catch {
        void cache.put(cacheKey, responseWithHeaders.clone());
      }

      return responseWithHeaders;
    } catch (putErr) {
      console.warn("[Edge Cache] put error:", putErr);
    }
  }

  return freshResponse;
}
