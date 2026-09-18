/**
 * Strict domain validator, SSRF preventer, and URL normalizer for competitor pages.
 * Ensures added routes belong to valid public domains and prevents Server-Side Request Forgery.
 */

export interface ValidationResult {
  isValid: boolean;
  normalizedUrl: string;
  normalizedPath: string;
  pageType:
    | "homepage"
    | "pricing"
    | "features"
    | "changelog"
    | "docs"
    | "landing-page"
    | "other";
  errorMessage?: string;
}

/**
 * Checks whether a given hostname is a forbidden private / internal IP or cloud metadata service.
 * Protects crawler pipelines from SSRF vulnerabilities.
 */
export function isForbiddenHost(host: string): boolean {
  const clean = host.trim().toLowerCase();

  // Forbidden hostnames
  if (
    clean === "localhost" ||
    clean === "127.0.0.1" ||
    clean === "::1" ||
    clean === "0.0.0.0" ||
    clean === "metadata.google.internal" ||
    clean === "instance-data" ||
    clean.endsWith(".internal") ||
    clean.endsWith(".local") ||
    clean.endsWith(".localhost")
  ) {
    return true;
  }

  // IPv4 Private Range Checks
  const ipv4Regex = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
  const match = clean.match(ipv4Regex);
  if (match) {
    const octet1 = parseInt(match[1], 10);
    const octet2 = parseInt(match[2], 10);

    // 127.0.0.0/8 (Loopback)
    if (octet1 === 127) return true;
    // 10.0.0.0/8 (Private)
    if (octet1 === 10) return true;
    // 172.16.0.0/12 (Private)
    if (octet1 === 172 && octet2 >= 16 && octet2 <= 31) return true;
    // 192.168.0.0/16 (Private)
    if (octet1 === 192 && octet2 === 168) return true;
    // 169.254.0.0/16 (Link Local & AWS/GCP/Azure Metadata)
    if (octet1 === 169 && octet2 === 254) return true;
    // 0.0.0.0/8
    if (octet1 === 0) return true;
  }

  return false;
}

/**
 * Normalizes a domain string (e.g. "https://www.stripe.com/" -> "stripe.com")
 */
export function normalizeDomain(domain: string): string {
  return domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, ""); // remove port
}

/**
 * Determines page type based on URL path heuristics
 */
export function inferPageType(path: string): ValidationResult["pageType"] {
  const p = path.toLowerCase();
  if (p === "/" || p === "") return "homepage";
  if (
    p.includes("pricing") ||
    p.includes("plans") ||
    p.includes("tier") ||
    p.includes("billing") ||
    p.includes("cost")
  )
    return "pricing";
  if (
    p.includes("feature") ||
    p.includes("product") ||
    p.includes("solution") ||
    p.includes("integrat") ||
    p.includes("platform")
  )
    return "features";
  if (
    p.includes("changelog") ||
    p.includes("release") ||
    p.includes("whats-new") ||
    p.includes("updates") ||
    p.includes("news")
  )
    return "changelog";
  if (
    p.includes("doc") ||
    p.includes("api") ||
    p.includes("developer") ||
    p.includes("guide")
  )
    return "docs";
  if (
    p.includes("landing") ||
    p.includes("compare") ||
    p.includes("enterprise") ||
    p.includes("switch") ||
    p.includes("versus") ||
    p.includes("vs-")
  )
    return "landing-page";
  return "other";
}

/**
 * Validates whether an input URL belongs to the target competitor domain and is safe from SSRF.
 */
export function validateCompetitorUrl(
  inputUrl: string,
  competitorDomain: string,
): ValidationResult {
  const cleanInput = inputUrl.trim();
  const targetBase = normalizeDomain(competitorDomain);

  if (isForbiddenHost(targetBase)) {
    return {
      isValid: false,
      normalizedUrl: "",
      normalizedPath: "",
      pageType: "other",
      errorMessage: `Domain "${targetBase}" is a private or restricted network address.`,
    };
  }

  if (!cleanInput) {
    return {
      isValid: false,
      normalizedUrl: "",
      normalizedPath: "",
      pageType: "other",
      errorMessage: "URL or path is required.",
    };
  }

  // Handle relative paths (e.g. "/pricing", "pricing", "/features/crm")
  if (
    cleanInput.startsWith("/") ||
    (!cleanInput.includes("://") && !cleanInput.includes("."))
  ) {
    const formattedPath = cleanInput.startsWith("/")
      ? cleanInput
      : `/${cleanInput}`;
    const cleanPath = formattedPath.replace(/[?#].*$/, ""); // strip query/hash
    const fullUrl = `https://${targetBase}${cleanPath}`;
    return {
      isValid: true,
      normalizedUrl: fullUrl,
      normalizedPath: cleanPath,
      pageType: inferPageType(cleanPath),
    };
  }

  // Handle absolute URLs (e.g. "https://stripe.com/pricing", "http://docs.stripe.com/api")
  try {
    const urlObj = new URL(
      cleanInput.startsWith("http") ? cleanInput : `https://${cleanInput}`,
    );

    if (urlObj.protocol !== "http:" && urlObj.protocol !== "https:") {
      return {
        isValid: false,
        normalizedUrl: "",
        normalizedPath: "",
        pageType: "other",
        errorMessage: "Only HTTP and HTTPS protocols are permitted.",
      };
    }

    const inputHostname = normalizeDomain(urlObj.hostname);

    if (isForbiddenHost(inputHostname)) {
      return {
        isValid: false,
        normalizedUrl: "",
        normalizedPath: "",
        pageType: "other",
        errorMessage: `Target host "${inputHostname}" is restricted.`,
      };
    }

    // Check if inputHostname equals targetBase OR is a direct subdomain of targetBase
    const isExactMatch = inputHostname === targetBase;
    const isSubdomain = inputHostname.endsWith(`.${targetBase}`);

    if (!isExactMatch && !isSubdomain) {
      return {
        isValid: false,
        normalizedUrl: "",
        normalizedPath: "",
        pageType: "other",
        errorMessage: `URL host "${inputHostname}" does not match competitor domain "${targetBase}".`,
      };
    }

    const cleanPath = urlObj.pathname.replace(/\/$/, "") || "/";
    const fullUrl = `https://${urlObj.hostname}${cleanPath}`;

    return {
      isValid: true,
      normalizedUrl: fullUrl,
      normalizedPath: cleanPath,
      pageType: inferPageType(cleanPath),
    };
  } catch {
    return {
      isValid: false,
      normalizedUrl: "",
      normalizedPath: "",
      pageType: "other",
      errorMessage: "Invalid URL format.",
    };
  }
}
