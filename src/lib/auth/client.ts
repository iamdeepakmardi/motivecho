/**
 * Client-side deduplicated auth profile fetcher.
 * Prevents redundant HTTP requests when multiple UI components (e.g. Topbar, Sidebar)
 * mount simultaneously on the same page.
 */

let inFlightProfilePromise: Promise<any> | null = null;
let cachedProfileData: any = null;
let cacheExpiry = 0;

export async function getClientProfile(forceFresh: boolean = false): Promise<any> {
  const now = Date.now();
  if (!forceFresh && cachedProfileData && now < cacheExpiry) {
    return cachedProfileData;
  }

  if (inFlightProfilePromise) {
    return inFlightProfilePromise;
  }

  inFlightProfilePromise = fetch("/api/auth/profile")
    .then((res) => res.json())
    .then((data) => {
      if (data.success && data.data) {
        cachedProfileData = data.data;
        cacheExpiry = Date.now() + 30 * 1000; // 30s cache
        return data.data;
      }
      return null;
    })
    .catch((err) => {
      console.warn("[AuthClient] Profile fetch error:", err);
      return null;
    })
    .finally(() => {
      inFlightProfilePromise = null;
    });

  return inFlightProfilePromise;
}
