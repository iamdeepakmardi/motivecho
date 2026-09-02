/**
 * Strict domain validator and URL normalizer for competitor pages.
 * Ensures added routes belong to the competitor's registered root domain or subdomains.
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
 * Normalizes a domain string (e.g. "https://www.stripe.com/" -> "stripe.com")
 */
export function normalizeDomain(domain: string): string {
  return domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "");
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
 * Validates whether an input URL belongs to the target competitor domain
 */
export function validateCompetitorUrl(
  inputUrl: string,
  competitorDomain: string,
): ValidationResult {
  const cleanInput = inputUrl.trim();
  const targetBase = normalizeDomain(competitorDomain);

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
    const inputHostname = normalizeDomain(urlObj.hostname);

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
    const fullUrl = `${urlObj.protocol}//${urlObj.hostname}${cleanPath}`;

    return {
      isValid: true,
      normalizedUrl: fullUrl,
      normalizedPath: cleanPath,
      pageType: inferPageType(cleanPath),
    };
  } catch (err) {
    return {
      isValid: false,
      normalizedUrl: "",
      normalizedPath: "",
      pageType: "other",
      errorMessage: "Invalid URL format.",
    };
  }
}
