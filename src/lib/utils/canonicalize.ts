/**
 * Canonicalizes a user-submitted URL or domain string.
 * Example inputs:
 *  - "https://www.stripe.com/pricing/" -> "stripe.com"
 *  - "HTTP://NOTION.SO" -> "notion.so"
 *  - "linear.app/features" -> "linear.app"
 *  - "   sub.example.co.uk/   " -> "sub.example.co.uk"
 */
export function canonicalizeDomain(input: string): string {
  if (!input) return "";

  let cleaned = input.trim().toLowerCase();

  // Strip leading protocols
  cleaned = cleaned.replace(/^https?:\/\//, "");

  // Strip trailing slashes and any paths/query strings/hashes
  cleaned = cleaned.split("/")[0].split("?")[0].split("#")[0];

  // Strip www. prefix
  cleaned = cleaned.replace(/^www\./, "");

  // Strip trailing colons or port numbers
  cleaned = cleaned.split(":")[0];

  return cleaned.trim();
}

/**
 * Extracts both the canonical domain and any specific pathname provided by the user.
 * Example:
 *  - "https://linear.app/blog/some-post?utm_source=twitter"
 *    -> { canonicalDomain: "linear.app", pathname: "/blog/some-post", fullUrl: "https://linear.app/blog/some-post" }
 */
export function extractDomainAndPath(input: string): {
  canonicalDomain: string;
  pathname: string;
  fullUrl: string;
} {
  const canonicalDomain = canonicalizeDomain(input);
  if (!canonicalDomain) {
    return { canonicalDomain: "", pathname: "/", fullUrl: "" };
  }

  let pathname = "/";
  try {
    let normalized = input.trim();
    if (!/^https?:\/\//i.test(normalized)) {
      normalized = `https://${normalized}`;
    }
    const parsed = new URL(normalized);
    const rawPath = parsed.pathname.replace(/\/$/, "") || "/";
    pathname = rawPath;
  } catch {
    pathname = "/";
  }

  const fullUrl = pathname === "/" ? `https://${canonicalDomain}` : `https://${canonicalDomain}${pathname}`;
  return { canonicalDomain, pathname, fullUrl };
}

/**
 * Derives a human-friendly display name from a canonical domain.
 * e.g. "stripe.com" -> "Stripe", "supabase.com" -> "Supabase"
 */
export function formatDomainName(canonicalDomain: string): string {
  if (!canonicalDomain) return "";
  const base = canonicalDomain.split(".")[0];
  if (!base) return canonicalDomain;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

/**
 * Standardizes common page URLs based on canonical domain.
 */
export function getStandardPageUrl(
  canonicalDomain: string,
  pageType: string,
): string {
  const base = `https://${canonicalDomain}`;
  switch (pageType) {
    case "pricing":
      return `${base}/pricing`;
    case "changelog":
    case "changelog_hub":
      return `${base}/changelog`;
    case "security":
      return `${base}/security`;
    case "terms":
      return `${base}/terms`;
    case "homepage":
    default:
      return base;
  }
}

/**
 * Common tracking query parameter prefixes and names to strip during URL canonicalization
 */
const TRACKING_PARAM_REGEX = /^(utm_|ref|ref_|source|fbclid|gclid|mc_eid|_ga|_gl|msclkid|twclid)/i;

/**
 * Non-HTML static binary file extensions that cannot be monitored as web pages
 */
export const NON_HTML_EXTENSIONS = new Set([
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "svg",
  "ico",
  "bmp",
  "tiff",
  "zip",
  "tar",
  "gz",
  "rar",
  "7z",
  "xml",
  "json",
  "csv",
  "txt",
  "css",
  "js",
  "mjs",
  "ts",
  "mp3",
  "mp4",
  "webm",
  "avi",
  "mov",
  "exe",
  "dmg",
  "woff",
  "woff2",
  "ttf",
  "eot",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
]);

/**
 * Validates candidate URLs submitted for tracking:
 * - Checks for valid HTTP/HTTPS protocol (rejects javascript:, ftp:, data:, file:, etc.)
 * - Rejects non-HTML binary resources (PDF, images, zip archives, scripts, stylesheets, audio/video)
 */
export function validateCandidateUrl(input: string): {
  isValid: boolean;
  error?: string;
  normalizedUrl?: string;
} {
  if (!input || !input.trim()) {
    return { isValid: false, error: "URL cannot be empty" };
  }

  const trimmed = input.trim();

  // Reject unsupported protocols
  if (/^(javascript|data|vbscript|file|ftp):/i.test(trimmed)) {
    return {
      isValid: false,
      error: "Only standard HTTP and HTTPS web URLs are supported.",
    };
  }

  let parsed: URL;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(withProto);
  } catch {
    return {
      isValid: false,
      error: "Please enter a valid URL (e.g. https://competitor.com/pricing)",
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      isValid: false,
      error: "Only HTTP and HTTPS protocols are supported.",
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  if (!host || !host.includes(".")) {
    return {
      isValid: false,
      error: "Please enter a valid domain name (e.g. stripe.com).",
    };
  }

  // Check for non-HTML file extension in pathname
  const pathname = parsed.pathname.toLowerCase();
  const lastDot = pathname.lastIndexOf(".");
  if (lastDot !== -1 && lastDot > pathname.lastIndexOf("/")) {
    const ext = pathname.slice(lastDot + 1);
    if (NON_HTML_EXTENSIONS.has(ext)) {
      return {
        isValid: false,
        error: `Cannot monitor .${ext} static files. Please enter an HTML webpage URL.`,
      };
    }
  }

  const normalized = normalizePageUrl(trimmed);
  return { isValid: true, normalizedUrl: normalized };
}

/**
 * Normalizes a page URL for canonical database storage and deduplication:
 * - Ensures https:// protocol
 * - Lowercases hostname and strips www.
 * - Strips trailing slashes from non-root paths (/pricing/ -> /pricing, but / stays /)
 * - Strips marketing tracking query parameters (utm_*, ref, gclid, etc.) and hash fragments
 * - Preserves semantic query parameters if any (e.g. ?tab=enterprise)
 */
export function normalizePageUrl(
  rawUrl: string,
  canonicalDomain?: string,
): string {
  if (!rawUrl || !rawUrl.trim()) return "";

  let trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);
    const host = canonicalDomain || parsed.hostname.toLowerCase().replace(/^www\./, "");
    const cleanPath = parsed.pathname.replace(/\/+$/, "") || "/";

    // Clean tracking query parameters
    const cleanSearchParams = new URLSearchParams();
    parsed.searchParams.forEach((value, key) => {
      if (!TRACKING_PARAM_REGEX.test(key)) {
        cleanSearchParams.set(key, value);
      }
    });

    const search = cleanSearchParams.toString();
    const queryString = search ? `?${search}` : "";

    if (cleanPath === "/" && !queryString) {
      return `https://${host}`;
    }

    return `https://${host}${cleanPath}${queryString}`;
  } catch {
    // Fallback if URL constructor fails
    return trimmed.toLowerCase().replace(/^https?:\/\//, "https://").replace(/\/$/, "");
  }
}
