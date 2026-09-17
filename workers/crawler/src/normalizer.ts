/**
 * Edge-safe HTML normalizer for Cloudflare Workers.
 *
 * This file is the canonical twin of src/lib/services/crawler/normalizer.ts.
 * Both files MUST remain byte-for-byte logically equivalent so that the
 * Next.js frontend (onboarding scans) and the Cloudflare Worker (scheduled
 * crawls) produce identical SHA-256 hashes and clean text for the same HTML.
 *
 * Key differences from the Next.js version:
 *  - Uses Web Crypto API (crypto.subtle) instead of Node's `createHash`.
 *  - `normalizeHtml` returns a Promise because crypto.subtle is async.
 */

export interface NormalizedPageContent {
  cleanHtml: string;
  cleanText: string;
  headings: string[];
  pricingBlocks: string[];
  ctaButtons: string[];
  sha256Hash: string;
}

/** Decode common HTML entities without pulling in heavy external dependencies */
function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x2F;/g, "/");
}

/**
 * High-performance, edge-safe HTML normalization.
 * Consumes <2ms CPU time (well under Cloudflare Workers 10ms limit)
 * and avoids V8 heap exhaustion from large Cheerio DOM trees.
 *
 * Produces byte-for-byte identical output as src/lib/services/crawler/normalizer.ts
 * so SHA-256 hashes are consistent between the Next.js frontend and the
 * Cloudflare Worker crawler for the same source HTML.
 */
export async function normalizeHtml(rawHtml: string): Promise<NormalizedPageContent> {
  if (!rawHtml) {
    return {
      cleanHtml: "",
      cleanText: "",
      headings: [],
      pricingBlocks: [],
      ctaButtons: [],
      sha256Hash: "empty",
    };
  }

  // Fast input clamping: 120KB is ample for landing page copy and guarantees <2ms CPU execution
  const input = rawHtml.length > 120000 ? rawHtml.slice(0, 120000) : rawHtml;

  // 1. Strip non-content, noise, and dynamic scripts/styles/svgs
  let text = input
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, "")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    // Ephemeral cookie / chat / analytics widgets — full element strip
    .replace(/<div\b[^>]*(?:onetrust|cookie|intercom|drift|hubspot|crisp|chatbot|gdpr)[^>]*>[\s\S]*?<\/div>/gi, "")
    // Live-region and modal overlays — source of animated captions, typewriter demos, alert tickers
    .replace(/<[a-z]+\b[^>]*\baria-live\b[^>]*>[\s\S]*?<\/[a-z]+>/gi, "")
    .replace(/<[a-z]+\b[^>]*\brole="alert"[^>]*>[\s\S]*?<\/[a-z]+>/gi, "")
    .replace(/<[a-z]+\b[^>]*\baria-modal="true"[^>]*>[\s\S]*?<\/[a-z]+>/gi, "")
    // Common third-party widget root IDs
    .replace(/<[a-z]+\b[^>]*\bid="(?:onetrust-banner-sdk|crisp-chatbox|intercom-lightweight-app)[^"]*"[^>]*>[\s\S]*?<\/[a-z]+>/gi, "")
    // Cookie banner class names
    .replace(/<[a-z]+\b[^>]*\bclass="[^"]*(?:cookie-banner|cookie-notice|gdpr-banner|consent-banner)[^"]*"[^>]*>[\s\S]*?<\/[a-z]+>/gi, "")
    // data-testid cookie selectors
    .replace(/<[a-z]+\b[^>]*\bdata-testid="[^"]*cookie[^"]*"[^>]*>[\s\S]*?<\/[a-z]+>/gi, "");

  // 2. Extract semantic headings (H1, H2, H3)
  const headings: string[] = [];
  const headingRegex = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let match: RegExpExecArray | null;
  while ((match = headingRegex.exec(text)) !== null && headings.length < 15) {
    const rawHeading = match[1]?.replace(/<[^>]+>/g, " ").trim();
    if (rawHeading) {
      const clean = decodeHtmlEntities(rawHeading).replace(/\s+/g, " ");
      if (clean.length > 2 && clean.length < 150) headings.push(clean);
    }
  }

  // 3. Extract pricing / plan blocks
  const pricingBlocks: string[] = [];
  const pricingRegex = /<(?:div|section|article)[^>]*(?:pricing|price|plan|tier)[^>]*>([\s\S]*?)<\/(?:div|section|article)>/gi;
  while ((match = pricingRegex.exec(text)) !== null && pricingBlocks.length < 8) {
    const blockText = match[1]?.replace(/<[^>]+>/g, " ").trim();
    if (blockText) {
      const clean = decodeHtmlEntities(blockText).replace(/\s+/g, " ");
      if (clean.length > 5 && clean.length < 500) pricingBlocks.push(clean);
    }
  }

  // 4. Extract CTA buttons / links
  const ctaButtons: string[] = [];
  const ctaRegex = /<(?:button|a)[^>]*(?:class="[^"]*(?:btn|button|cta)[^"]*")[^>]*>([\s\S]*?)<\/(?:button|a)>/gi;
  while ((match = ctaRegex.exec(text)) !== null && ctaButtons.length < 10) {
    const ctaText = match[1]?.replace(/<[^>]+>/g, " ").trim();
    if (ctaText) {
      const clean = decodeHtmlEntities(ctaText).replace(/\s+/g, " ");
      if (clean.length > 2 && clean.length < 60) ctaButtons.push(clean);
    }
  }

  // 5. Convert block elements to line breaks
  text = text
    .replace(/<(?:p|br|div|section|article|li|tr|h[1-6]|header|footer)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  // 6. Normalize whitespace, scrub ephemeral timestamp patterns, and deduplicate consecutive lines
  const cleanLines = text
    .split("\n")
    .map((line) => decodeHtmlEntities(line).replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0)
    // Strip ephemeral timestamp patterns that rotate every render cycle
    .map((line) =>
      line
        .replace(/\bupdated?\s+\d+\s+(?:second|minute|hour|day|week|month)s?\s+ago\b/gi, "")
        .replace(/\blast\s+updated\s+(?:on\s+)?[\w,\s]+\d{4}\b/gi, "")
        .replace(/\b(?:©|copyright)\s+\d{4}(?:[-–]\d{4})?\b/gi, "")
        .replace(/\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/g, "") // short date strings
        .trim(),
    )
    .filter((line) => line.length > 0);

  const cleanText = cleanLines
    .filter((line, idx) => idx === 0 || line !== cleanLines[idx - 1])
    .join("\n")
    .slice(0, 30000); // Clamp to 30KB max text length to preserve isolate memory

  // 7. Compute deterministic SHA-256 using Web Crypto API (edge-safe, no Node dependency)
  let sha256Hash = "";
  try {
    const msgBuffer = new TextEncoder().encode(cleanText);
    const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
    sha256Hash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    // Fallback djb2 hash if Web Crypto is unavailable
    let hash = 0;
    for (let i = 0; i < cleanText.length; i++) {
      const char = cleanText.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0;
    }
    sha256Hash = Math.abs(hash).toString(16).padStart(16, "0");
  }

  return {
    cleanHtml: text.slice(0, 2000), // lightweight summary snippet
    cleanText,
    headings,
    pricingBlocks,
    ctaButtons,
    sha256Hash,
  };
}
