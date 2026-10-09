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

  const fullUrl =
    pathname === "/"
      ? `https://${canonicalDomain}`
      : `https://${canonicalDomain}${pathname}`;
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
const TRACKING_PARAM_REGEX =
  /^(utm_|ref|ref_|source|fbclid|gclid|mc_eid|_ga|_gl|msclkid|twclid)/i;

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
 * Checks whether a given hostname or IP corresponds to private networks, loopback addresses,
 * link-local/cloud-metadata endpoints, or internal local domains.
 */
export function isPrivateOrInternalHost(rawHost: string): boolean {
  if (!rawHost) return true;

  // Clean brackets for IPv6 and lowercase
  const host = rawHost
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "");

  // Known local/internal domain suffixes and metadata endpoints
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".lan") ||
    host.endsWith(".home.arpa") ||
    host.endsWith(".svc") ||
    host.endsWith(".cluster.local") ||
    host.endsWith(".corp") ||
    host === "metadata.google.internal"
  ) {
    return true;
  }

  // Integer DWORD notation (e.g. 2130706433 for 127.0.0.1)
  if (/^\d+$/.test(host)) {
    const num = Number(host);
    if (!isNaN(num) && num >= 0 && num <= 4294967295) {
      const a = (num >>> 24) & 255;
      const b = (num >>> 16) & 255;
      const c = (num >>> 8) & 255;
      const d = num & 255;
      return isPrivateOrInternalHost(`${a}.${b}.${c}.${d}`);
    }
    return true;
  }

  // Hex DWORD notation (e.g. 0x7f000001)
  if (/^0x[0-9a-f]+$/i.test(host)) {
    const num = parseInt(host, 16);
    if (!isNaN(num) && num >= 0 && num <= 4294967295) {
      const a = (num >>> 24) & 255;
      const b = (num >>> 16) & 255;
      const c = (num >>> 8) & 255;
      const d = num & 255;
      return isPrivateOrInternalHost(`${a}.${b}.${c}.${d}`);
    }
    return true;
  }

  // IPv4 format check (including octal/hex octets like 0177.0.0.1 or 0x7f.0.0.1)
  const ipv4Parts = host.split(".");
  if (ipv4Parts.length === 4) {
    const octets = ipv4Parts.map((part) => {
      if (/^0x[0-9a-f]+$/i.test(part)) return parseInt(part, 16);
      if (/^0[0-7]+$/.test(part)) return parseInt(part, 8);
      if (/^\d+$/.test(part)) return parseInt(part, 10);
      return NaN;
    });

    if (octets.some((o) => isNaN(o) || o < 0 || o > 255)) return true; // Malformed IP

    const [a, b] = octets;
    if (a === 0) return true; // 0.0.0.0/8 (current network)
    if (a === 10) return true; // 10.0.0.0/8 (private)
    if (a === 127) return true; // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & AWS/GCP/Azure metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (private)
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 (private)
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (Carrier-grade NAT)
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmark)
    if (a >= 224) return true; // 224.0.0.0/4 (multicast & reserved)

    return false;
  }

  // IPv6 format check (must contain at least one colon)
  if (host.includes(":")) {
    if (
      host === "::1" ||
      host === "::" ||
      /^0*(?::0*)*:1$/.test(host)
    ) {
      return true;
    }
    // IPv6 Unique Local (fc00::/7 -> fc or fd)
    if (/^f[cd][0-9a-f]{0,2}:/i.test(host)) {
      return true;
    }
    // IPv6 Link-Local (fe80::/10)
    if (/^fe[89ab][0-9a-f]{0,2}:/i.test(host)) {
      return true;
    }
    // IPv4-mapped IPv6 (::ffff:w.x.y.z or 0:0:0:0:0:ffff:w.x.y.z or ::ffff:hex:hex)
    if (/(?:^|:)ffff:(?:[0-9a-f]+(?::|\.))/i.test(host) || host.startsWith("::ffff:")) {
      const idx = host.toLowerCase().lastIndexOf("ffff:");
      const mapped = host.slice(idx + 5);
      if (mapped.includes(".")) {
        return isPrivateOrInternalHost(mapped);
      }
      const hexParts = mapped.split(":");
      if (hexParts.length === 2) {
        const p1 = parseInt(hexParts[0], 16);
        const p2 = parseInt(hexParts[1], 16);
        if (!isNaN(p1) && !isNaN(p2)) {
          const ipStr = `${(p1 >> 8) & 255}.${p1 & 255}.${(p2 >> 8) & 255}.${p2 & 255}`;
          return isPrivateOrInternalHost(ipStr);
        }
      }
      return true;
    }
    return false;
  }

  return false;
}

/**
 * Validates candidate URLs submitted for tracking:
 * - Checks for valid HTTP/HTTPS protocol (rejects javascript:, ftp:, data:, file:, etc.)
 * - Blocks private networks, loopbacks, internal hostnames and cloud metadata endpoints (SSRF guard)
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
    const withProto = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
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

  // SSRF Protection: Reject internal IPs, loopbacks, link-local, and cloud metadata endpoints
  if (isPrivateOrInternalHost(host)) {
    return {
      isValid: false,
      error:
        "Private networks, loopback addresses, and cloud metadata endpoints cannot be monitored.",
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
 * Validates candidate sitemap URLs submitted for discovery/monitoring:
 * - Checks for valid HTTP/HTTPS protocol
 * - Blocks private networks, loopbacks, internal hostnames and cloud metadata endpoints (SSRF guard)
 * - Allows .xml, .xml.gz, .gz, .txt, or standard web pathnames (e.g. /sitemap)
 * - Rejects dangerous executable binaries (.exe, .dmg, .zip, etc.)
 */
export function validateSitemapUrl(input: string): {
  isValid: boolean;
  error?: string;
  normalizedUrl?: string;
} {
  if (!input || !input.trim()) {
    return { isValid: false, error: "Sitemap URL cannot be empty" };
  }

  const trimmed = input.trim();

  // Reject unsupported protocols
  if (/^(javascript|data|vbscript|file|ftp):/i.test(trimmed)) {
    return {
      isValid: false,
      error: "Only standard HTTP and HTTPS sitemap URLs are supported.",
    };
  }

  let parsed: URL;
  try {
    const withProto = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    parsed = new URL(withProto);
  } catch {
    return {
      isValid: false,
      error:
        "Please enter a valid sitemap URL (e.g. https://competitor.com/sitemap.xml)",
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      isValid: false,
      error: "Only HTTP and HTTPS protocols are supported for sitemaps.",
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  if (!host || !host.includes(".")) {
    return {
      isValid: false,
      error: "Please enter a valid domain name for the sitemap.",
    };
  }

  // SSRF Protection: Reject internal IPs, loopbacks, link-local, and cloud metadata endpoints
  if (isPrivateOrInternalHost(host)) {
    return {
      isValid: false,
      error:
        "Private networks, loopback addresses, and cloud metadata endpoints cannot be accessed.",
    };
  }

  // Rejects dangerous executable binaries and arbitrary non-sitemap media files
  const pathname = parsed.pathname.toLowerCase();
  const lastDot = pathname.lastIndexOf(".");
  if (lastDot !== -1 && lastDot > pathname.lastIndexOf("/")) {
    const ext = pathname.slice(lastDot + 1);
    const DANGEROUS_EXTENSIONS = new Set([
      "exe",
      "dmg",
      "bin",
      "sh",
      "bat",
      "cmd",
      "js",
      "mjs",
      "ts",
      "mp3",
      "mp4",
      "webm",
      "avi",
      "mov",
      "zip",
      "tar",
      "rar",
      "7z",
      "png",
      "jpg",
      "jpeg",
      "gif",
      "webp",
      "ico",
      "svg",
      "pdf",
      "docx",
      "xlsx",
    ]);
    if (DANGEROUS_EXTENSIONS.has(ext)) {
      return {
        isValid: false,
        error: `Cannot use .${ext} files as sitemap. Please provide an XML or text sitemap URL.`,
      };
    }
  }

  return { isValid: true, normalizedUrl: parsed.toString() };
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
    const host =
      canonicalDomain || parsed.hostname.toLowerCase().replace(/^www\./, "");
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
    return trimmed
      .toLowerCase()
      .replace(/^https?:\/\//, "https://")
      .replace(/\/$/, "");
  }
}
