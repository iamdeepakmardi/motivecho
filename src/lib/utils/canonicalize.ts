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
