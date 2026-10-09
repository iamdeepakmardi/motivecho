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
  isSoft404: boolean;
}

/** Decode common HTML entities without pulling in heavy external dependencies */
function decodeHtmlEntities(str: string): string {
  return (
    str
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/&#x2F;/g, "/")
      // Block 1D: Extended entity decoding for marketing copy
      .replace(/&thinsp;|&#8201;/g, " ")
      .replace(/&mdash;|&#8212;/g, "—")
      .replace(/&ndash;|&#8211;/g, "–")
      .replace(/&hellip;|&#8230;/g, "…")
      .replace(/&trade;|&#8482;/g, "™")
      .replace(/&reg;|&#174;/g, "®")
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) =>
        String.fromCharCode(parseInt(h, 16)),
      )
  );
}

/**
 * Strips matched elements including arbitrarily nested children of the same tag name.
 * Prevents regex backreference truncation vulnerabilities where `<div class="cookie"><div>...</div></div>`
 * stops at the first inner `</div>` and leaks the remaining DOM into the diff.
 */
export function stripBalancedElements(
  html: string,
  selectorPattern: RegExp,
): string {
  let result = html;
  let m: RegExpExecArray | null;
  let iterations = 0;
  const re = new RegExp(selectorPattern.source, selectorPattern.flags);
  while ((m = re.exec(result)) !== null && iterations++ < 50) {
    const startIdx = m.index;
    const openTag = m[0];
    const tagMatch = openTag.match(/^<([a-z0-9_-]+)/i);
    if (!tagMatch) break;
    const tagName = tagMatch[1].toLowerCase();

    let depth = 1;
    let cursor = startIdx + openTag.length;
    const scanRegex = new RegExp(`<\/?${tagName}\\b[^>]*>`, "gi");
    scanRegex.lastIndex = cursor;

    let nextTag: RegExpExecArray | null;
    let endIdx = -1;
    while ((nextTag = scanRegex.exec(result)) !== null) {
      if (nextTag[0].startsWith("</")) {
        depth--;
        if (depth === 0) {
          endIdx = nextTag.index + nextTag[0].length;
          break;
        }
      } else if (!nextTag[0].endsWith("/>")) {
        depth++;
      }
    }

    if (endIdx !== -1) {
      result = result.slice(0, startIdx) + result.slice(endIdx);
      re.lastIndex = 0;
    } else {
      result = result.slice(0, startIdx) + result.slice(startIdx + openTag.length);
      re.lastIndex = 0;
    }
  }
  return result;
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
export async function normalizeHtml(
  rawHtml: string,
): Promise<NormalizedPageContent> {
  if (!rawHtml) {
    return {
      cleanHtml: "",
      cleanText: "",
      headings: [],
      pricingBlocks: [],
      ctaButtons: [],
      sha256Hash: "empty",
      isSoft404: false,
    };
  }

  // Block 1C: Unicode normalization — applied before any regex processing
  // Eliminates byte-level hash divergence from invisible/composed characters.
  // We allow up to 2MB for stripping heavy non-content tags (<style>, <script>, <svg>)
  // so tags are never severed mid-attribute or missing their closing tags.
  const input = (rawHtml.length > 2000000 ? rawHtml.slice(0, 2000000) : rawHtml)
    .normalize("NFC") // Normalize composed/decomposed Unicode (café vs cafe+combining accent)
    .replace(/[\u00AD]/g, "") // Soft hyphen (invisible, used in copy-pasted marketing text)
    .replace(/[\u200B-\u200D\uFEFF]/g, "") // Zero-width space/joiner/non-joiner/BOM
    .replace(/\u00A0/g, " "); // Non-breaking space → regular space (raw form; &nbsp; handled in entity decoder)

  // 1. Strip non-content, noise, boilerplate, and dynamic scripts/styles/svgs
  let text = input
    // Block 1A: Metadata / SEO tags that rotate — strip BEFORE general <script> strip
    .replace(
      /<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi,
      "",
    ) // JSON-LD (dateModified, @id URLs, offer prices)
    .replace(
      /<script\b[^>]*(?:id="__NEXT_DATA__"|type="application\/json")[^>]*>[\s\S]*?<\/script>/gi,
      "",
    ) // Next.js hydration data / state payloads
    .replace(
      /<meta\b[^>]*(?:property|name)="(?:og:|twitter:|fb:|csrf-token|csrf-param)[^"]*"[^>]*>/gi,
      "",
    ) // OG / Twitter / FB meta / CSRF tokens
    .replace(
      /<link\b[^>]*rel="(?:canonical|alternate|preload|prefetch|modulepreload|dns-prefetch|preconnect|manifest|apple-touch-icon|shortcut icon)[^"]*"[^>]*>/gi,
      "",
    ) // Canonical, hreflang, preload, prefetch, manifest links
    // General noise strip
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, "")
    .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, "")
    .replace(/<dialog\b[^>]*>[\s\S]*?<\/dialog>/gi, "")
    .replace(/<astro-island\b[^>]*>[\s\S]*?<\/astro-island>/gi, "")
    .replace(/<astro-island\b[^>]*>/gi, "")
    // Strip Next.js App Router RSC stream payloads containing buildIds and Vinext streaming
    .replace(/self\.__next_f\.push\([\s\S]*?\);?/gi, "")
    .replace(/(?:\(\(self\[Symbol\.for\("vinext[^)]*"\)\][\s\S]*?\.rsc\.push\([\s\S]*?\);?)/gi, "")
    .replace(/\.rsc\.push\([\s\S]*?\);?/gi, "")
    // Strip inlined @font-face and @import CSS rules (whether inside or outside style tags)
    .replace(/@font-face\s*\{[\s\S]*?\}/gi, "")
    .replace(/@import\s+(?:url\([^)]+\)|['"][^'"]+['"])[^;]*;?/gi, "")
    .replace(/@keyframes\s+[^{]+\{[\s\S]*?\}\s*\}/gi, "")
    // Edge Case 8: Preserve feature table checkmark/cross semantics before stripping SVGs
    .replace(/<svg\b[^>]*\baria-label="([^"]+)"[^>]*>[\s\S]*?<\/svg>/gi, " $1 ")
    .replace(
      /<svg\b[^>]*>(?:[\s\S]*?<title>([^<]+)<\/title>)?[\s\S]*?<\/svg>/gi,
      (match, title) => {
        if (title && title.trim()) return ` ${title.trim()} `;
        if (/\b(?:check|checkmark|icon-check|included|yes)\b/i.test(match))
          return " [Included] ";
        if (
          /\b(?:cross|close|icon-x|icon-cross|not-included|minus|dash|no)\b/i.test(
            match,
          )
        )
          return " [Not Included] ";
        return "";
      },
    )
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    // Layer 3: Dynamic Canvas, 3D Spline, Video, Audio & Lottie embeds
    .replace(/<canvas\b[^>]*>[\s\S]*?<\/canvas>/gi, "")
    .replace(/<video\b[^>]*>[\s\S]*?<\/video>/gi, "")
    .replace(/<audio\b[^>]*>[\s\S]*?<\/audio>/gi, "")
    .replace(/<spline-viewer\b[^>]*>[\s\S]*?<\/spline-viewer>/gi, "")
    .replace(/<lottie-player\b[^>]*>[\s\S]*?<\/lottie-player>/gi, "")
    .replace(/<dotlottie-player\b[^>]*>[\s\S]*?<\/dotlottie-player>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<marquee\b[^>]*>[\s\S]*?<\/marquee>/gi, "");

  // Balanced tag stripping: eliminates nested tag residue leakage for banners, navs, and footers
  text = stripBalancedElements(
    text,
    /<(?:div|section|aside|dialog|form)\b[^>]*(?:id|class)=["'][^"']*\b(?:onetrust-banner|cookiebot|consent-banner|cookie-notice|cookie-banner)\b[^"']*>/gi,
  );
  text = stripBalancedElements(text, /<nav\b[^>]*>/gi);
  text = stripBalancedElements(text, /<footer\b[^>]*>/gi);
  text = stripBalancedElements(
    text,
    /<(?:div|section|aside)\b[^>]*\brole=["'](?:navigation|contentinfo)["'][^>]*>/gi,
  );
  text = stripBalancedElements(
    text,
    /<(?:div|section|aside|header|p)\b[^>]*(?:class|id)=["'][^"']*\b(?:announcement-bar|announcement-banner|top-banner|banner-top|promo-banner|notification-bar|alert-banner|hiring-banner)\b[^"']*>/gi,
  );
  text = stripBalancedElements(
    text,
    /<(?:div|section|aside)\b[^>]*(?:class|id)=["'][^"']*\b(?:marquee|ticker|infinite-scroll|logo-cloud|partners-marquee)\b[^"']*>/gi,
  );
  text = stripBalancedElements(
    text,
    /<(?:div|section|aside)\b[^>]*(?:class|id)=["'][^"']*\b(?:trustpilot|g2-widget|capterra|testimonial-slider|review-slider|rotating-quote)\b[^"']*>/gi,
  );

    // Part 1.2: Strip genuinely hidden elements (display:none, visibility:hidden, hidden attribute, aria-hidden)
    // Note: \bhidden(?:\s*=\s*["'][^"']*["'])? matches the HTML hidden attribute on tags without matching Tailwind overflow-hidden classes.
    text = text
      .replace(
      /<([a-z][a-z0-9_-]*)\b[^>]*\bstyle="[^"]*(?:display:\s*none|visibility:\s*hidden)[^"]*"[^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    .replace(
      /<([a-z][a-z0-9_-]*)\b(?=[^>]*?(?:\s+hidden(?=[\s>/])|\s+hidden=["'](?:hidden|true)?["']))[^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    .replace(
      /<([a-z][a-z0-9_-]*)\b[^>]*\baria-hidden="true"[^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )

    // Layer 3: Chat and support widget iframes/scripts (Intercom, Zendesk, Freshdesk, Tidio, etc.)
    .replace(
      /<([a-z][a-z0-9_-]*)\b[^>]*(?:id|class)=["'][^"']*\b(?:zendesk|freshdesk|tidio|helpscout|zopim|tawkto|livechat)\b[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    // Ephemeral cookie / chat / analytics widgets — target explicit widget containers so class="crisp-pricing" is not stripped
    .replace(
      /<([a-z][a-z0-9_-]*)\b[^>]*(?:id|class)=["'][^"']*\b(?:onetrust-banner|cookie-notice|cookie-banner|intercom-frame|intercom-lightweight-app|drift-widget|crisp-chatbox|crisp-client|chatbot-frame|gdpr-banner)\b[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    // Ad slots & A/B testing containers (Google AdSense, GPT, Taboola, Outbrain, Optimizely, VWO)
    .replace(
      /<ins\b[^>]*class="[^"]*adsbygoogle[^"]*"[^>]*>[\s\S]*?<\/ins>/gi,
      "",
    )
    .replace(
      /<([a-z][a-z0-9_-]*)\b[^>]*(?:id|class)=["'][^"']*\b(?:google_ad|div-gpt-ad|ad-container|advertisement|outbrain|taboola|mediavine|optimizely|vwo)\b[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    // Live-region and modal overlays — source of animated captions, typewriter demos, alert tickers
    .replace(/<([a-z][a-z0-9_-]*)\b[^>]*\baria-live\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<([a-z][a-z0-9_-]*)\b[^>]*\brole="alert"[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<([a-z][a-z0-9_-]*)\b[^>]*\baria-modal="true"[^>]*>[\s\S]*?<\/\1>/gi, "")
    // Common third-party widget root IDs
    .replace(
      /<([a-z][a-z0-9_-]*)\b[^>]*\bid="(?:onetrust-banner-sdk|crisp-chatbox|intercom-lightweight-app)[^"]*"[^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    // Cookie banner class names
    .replace(
      /<([a-z][a-z0-9_-]*)\b[^>]*\bclass="[^"]*\b(?:cookie-banner|cookie-notice|gdpr-banner|consent-banner)\b[^"]*"[^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    // Extended consent, privacy, and feedback widget elements
    .replace(
      /<([a-z][a-z0-9_-]*)\b[^>]*(?:id|class)=["'][^"']*\b(?:didomi|trustarc|axeptio|klaro|quantcast|cookiebot|usercentrics|termly|hotjar|fullstory|userguiding|beamer|pendo|chameleon|appcues|walkme)\b[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    // Strip anti-CSRF, nonce, and rotating session inputs (prevent false-positive diffs on every page load)
    .replace(
      /<input\b[^>]*(?:name|id|data-testid)="[^"]*(?:csrf|_token|nonce|session|authenticity_token|__RequestVerificationToken)[^"]*"[^>]*>/gi,
      "",
    )
    // Geo/currency/language selectors that introduce locale-dependent false-positive differences
    .replace(
      /<([a-z][a-z0-9_-]*)\b[^>]*(?:id|class)=["'][^"']*\b(?:currency-picker|lang-selector|language-selector|country-selector|timezone-picker)\b[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    // data-testid cookie selectors
    .replace(
      /<([a-z][a-z0-9_-]*)\b[^>]*\bdata-testid="[^"]*cookie[^"]*"[^>]*>[\s\S]*?<\/\1>/gi,
      "",
    );

  // Block 1B: Strip volatile attribute values from remaining tags
  text = text
    .replace(/\s+nonce=['"][^'"]*['"]/gi, "")
    .replace(
      /\s+data-(?:hydration|react|session|visitor|nonce|state|build-id|deployment-id|trace-id|request-id|optimizely|v-[a-z0-9]+)[^=]*=['"][^'"]*['"]/gi,
      "",
    )
    .replace(
      /\s+id=['"](?:radix-|headlessui-|floating-ui-|__next)[^'"]*['"]/gi,
      "",
    )
    .replace(
      /\s+style=['"][^'"]*(?:animation|transform|opacity|transition)[^'"]*['"]/gi,
      "",
    )
    // Strip dynamic tracking and analytics URL query parameters (utm_*, gclid, fbclid, msclkid, ref, etc.)
    .replace(
      /[?&](?:utm_[a-z]+|gclid|fbclid|msclkid|mc_cid|mc_eid|_ga|_gl|ref|srsltid)=[a-zA-Z0-9_%-]+/gi,
      "",
    )
    // Strip asset cache-busting query parameters (?v=..., ?ts=...)
    .replace(/\?(?:v|ver|version|t|ts|hash|cb)=[a-zA-Z0-9_\-]+/gi, "");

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
  const pricingRegex =
    /<(?:div|section|article)[^>]*(?:pricing|price|plan|tier)[^>]*>([\s\S]*?)<\/(?:div|section|article)>/gi;
  while (
    (match = pricingRegex.exec(text)) !== null &&
    pricingBlocks.length < 8
  ) {
    const blockText = match[1]?.replace(/<[^>]+>/g, " ").trim();
    if (blockText) {
      const clean = decodeHtmlEntities(blockText).replace(/\s+/g, " ");
      if (clean.length > 5 && clean.length < 500) pricingBlocks.push(clean);
    }
  }

  // 4. Extract CTA buttons / links
  const ctaButtons: string[] = [];
  const ctaRegex =
    /<(?:button|a)[^>]*(?:class="[^"]*(?:btn|button|cta)[^"]*")[^>]*>([\s\S]*?)<\/(?:button|a)>/gi;
  while ((match = ctaRegex.exec(text)) !== null && ctaButtons.length < 10) {
    const ctaText = match[1]?.replace(/<[^>]+>/g, " ").trim();
    if (ctaText) {
      const clean = decodeHtmlEntities(ctaText).replace(/\s+/g, " ");
      if (clean.length > 2 && clean.length < 60) ctaButtons.push(clean);
    }
  }

  // 5. Convert all structural & block elements to line breaks to preserve natural layout text
  text = text
    .replace(
      /<(?:p|div|section|article|main|header|footer|nav|aside|li|tr|h[1-6]|form|fieldset|pre|blockquote|dl|dt|dd|figure|figcaption|table|thead|tbody|ul|ol|hr)\b[^>]*>/gi,
      "\n",
    )
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/<[^>]*$/g, " "); // Strip any trailing unclosed tag fragment

  // 6. Normalize whitespace, scrub ephemeral timestamp/counter patterns, and deduplicate consecutive lines
  const cleanText = normalizeExtractedText(text);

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

  // Soft-404 detection (Item 25 & Edge Case 7)
  const isSoft404 = isSoft404Content(rawHtml, cleanText);

  return {
    cleanHtml: text.slice(0, 2000), // lightweight summary snippet
    cleanText,
    headings,
    pricingBlocks,
    ctaButtons,
    sha256Hash,
    isSoft404,
  };
}

/**
 * Normalizes multi-line raw text (from HTML or browser innerText):
 * - Decodes HTML entities
 * - Scrubs ephemeral timestamps, ISO strings, relative times ("3 hours ago")
 * - Scrubs live countdown clocks ("02d 14h 32m 10s", "12:45:30")
 * - Normalizes vanity metrics to [METRIC_COUNTER]
 * - Strips hashed CSS classes
 * - Deduplicates consecutive identical lines and clamps length to 30KB
 */
export function normalizeExtractedText(rawText: string): string {
  if (!rawText) return "";
  const cleanLines = rawText
    .split("\n")
    .map((line) => decodeHtmlEntities(line).replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0)
    // Strip leaked CSS font definitions, base64 data, RSC stream payloads, leaked stylesheets, and SVG tags
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed) return false;
      if (/^@(?:font-face|import|keyframes|layer|media)\b/i.test(trimmed)) return false;
      if (trimmed.includes("font-display:") || trimmed.includes("font-family:")) return false;
      if (/data:font\/(?:woff2?|ttf|otf)/i.test(trimmed)) return false;
      if (/base64,[A-Za-z0-9+/=]{30,}/.test(trimmed)) return false;
      if (
        /(?:self\.__next_f|vinext\.navigationRuntime|bootstrap\.rsc|\.rsc\.push|Object\.defineProperty|Object\.getOwnPropertyDescriptor|MdxJsReact|useMDXComponents|_jsx_runtime|<astro-island|strapi-provider|strapiapp\.com|Loading draft mode toggle)/i.test(
          trimmed,
        )
      ) {
        return false;
      }

      // CSS leaked stylesheets and Tailwind tokens
      if (
        trimmed.includes("--tw-") ||
        trimmed.includes("--viewport-padding") ||
        trimmed.includes("--fontFamily") ||
        trimmed.includes("--ctaFont") ||
        trimmed.includes("--iconHover") ||
        trimmed.includes("--ds-") ||
        trimmed.includes("! tailwindcss") ||
        trimmed.includes("@layer base") ||
        trimmed.includes("@layer utilities") ||
        trimmed.includes("@layer components") ||
        trimmed.includes("@media (prefers-reduced-motion") ||
        trimmed.startsWith("/*") ||
        trimmed.endsWith("*/") ||
        trimmed.includes("ProductIcon--")
      ) {
        return false;
      }
      if (
        /^[.#:*[\]\w,-]+\s*\{/i.test(trimmed) ||
        /^(?:::backdrop|\*|body|html|:root)\b/i.test(trimmed)
      ) {
        if (trimmed.includes(":") && (trimmed.includes(";") || trimmed.includes("}"))) {
          return false;
        }
      }
      if (
        /\b(?:background-color|box-sizing|border-radius|font-size|line-height|text-align|margin-top|padding-left|z-index|pointer-events|transform|animation|transition)\s*:/i.test(
          trimmed,
        ) &&
        (trimmed.includes(";") || trimmed.includes("}"))
      ) {
        return false;
      }

      // Leaked or truncated HTML / SVG tags and path vectors
      if (
        /^<[a-z0-9_-]+/i.test(trimmed) ||
        /<\/[a-z0-9_-]+>$/i.test(trimmed) ||
        trimmed.includes("<path ") ||
        trimmed.includes("<svg ") ||
        trimmed.includes("</svg>") ||
        trimmed.includes("<astro-island")
      ) {
        return false;
      }
      if (/\bd=["'][Mm][^"']{5,}/i.test(trimmed) || /\bd=["']M/i.test(trimmed)) {
        return false;
      }
      if (
        trimmed.includes("data-wf-") ||
        (/\b(?:class|id|data-[a-z0-9_-]+|aria-[a-z0-9_-]+|style)=["']/i.test(trimmed) &&
          (trimmed.includes("<") || trimmed.includes(">") || trimmed.includes("SiteMobileMenuSection") || trimmed.includes("RefreshedNavigation")))
      ) {
        return false;
      }

      // Leaked JSON CMS / Hydration state (Strapi, Sanity, Contentlayer, Next.js)
      if (
        (trimmed.includes('\\"_key\\"') ||
          trimmed.includes('\\"_type\\"') ||
          trimmed.includes('\\"_id\\"') ||
          trimmed.includes('\\"provider\\"') ||
          trimmed.includes('\\"snippet_code\\"') ||
          trimmed.includes('\\"documentId\\"') ||
          trimmed.includes('\\"sidePanelContent\\"') ||
          trimmed.includes('\\"changelogEntry\\"') ||
          trimmed.includes('\\"children\\":[')) &&
        (trimmed.includes("\\\"") || trimmed.includes("{") || trimmed.includes("}"))
      ) {
        return false;
      }
      if (
        (trimmed.startsWith("[{") || trimmed.startsWith('{"') || trimmed.includes('"node":[')) &&
        (trimmed.includes('"_key":') ||
          trimmed.includes('"_type":') ||
          trimmed.includes('"_id":') ||
          trimmed.includes('"provider":') ||
          trimmed.includes('"canonicalSlug":') ||
          trimmed.includes('"cl-entry:') ||
          trimmed.includes('"cl-year:') ||
          trimmed.includes('"title":'))
      ) {
        return false;
      }

      // Cookie notices & consent preferences
      if (
        /\b(?:we use (?:third-party |strictly necessary )?cookies|cookie (?:policy|notice|preferences|settings|banner)|manage cookies|accept (?:all )?cookies|reject (?:all )?cookies|essential cookies|strictly necessary cookies|do not share my information|save my preferences|consent to (?:our use of )?cookies|legally-required cookie banner|single in-house cookie|no data is sent to a third party|cookies that are categorised as|stored on your browser as they are essential|to stop your information being shared|preferences, and show personalised ads|third-party cookies operate and handle your data|cookie-policy|opt-out of cookies)\b/i.test(
          trimmed,
        )
      ) {
        return false;
      }
      if (
        /^(?:do not share my information|do not sell my info(?:rmation)?|do not sell or share my personal information|save my preferences|save preferences|manage preferences|cookie settings|reject all|accept all)(?:\s*(?:reject all|accept all|save my preferences|save preferences))?$/i.test(
          trimmed,
        )
      ) {
        return false;
      }

      // Marketing release update counters & adjectives (e.g. "14 show-stopping updates")
      if (
        /\b\d+\s+(?:show-stopping|spectacular|mind-blowing|earth-shattering|game-changing|jaw-dropping|awe-inspiring|groundbreaking)\s+updates\b/i.test(
          trimmed,
        )
      ) {
        return false;
      }

      return true;
    })
    // Block 1E: Strip ephemeral timestamp and counter patterns
    .map((line) =>
      line
        // Existing patterns
        .replace(/\[spa_fingerprint:[^\]]+\]/gi, "")
        .replace(
          /\bupdated?\s+\d+\s+(?:second|minute|hour|day|week|month)s?\s+ago\b/gi,
          "",
        )
        .replace(/\b(?:just now|moments? ago|\d+\s*(?:s|m|h|d)\s*ago)\b/gi, "")
        .replace(
          /\b(?:today|yesterday)\s+at\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?\b/gi,
          "",
        )
        .replace(/\blast\s+updated\s+(?:on\s+)?[\w,\s]+\d{4}\b/gi, "")
        .replace(/\b(?:©|copyright)\s+\d{4}(?:[-–]\d{4})?\b/gi, "")
        .replace(/\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/g, "") // short date strings
        // NEW: Extended timestamp patterns
        .replace(/\bQ[1-4]\s+\d{4}\b/gi, "") // "Q3 2026 Roadmap"
        .replace(
          /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}\b/gi,
          "",
        ) // "September 2026"
        .replace(/\bVersion\s+[\d.]+(?:\s*[-–]\s*[\w\s]+\d{4})?\b/gi, "") // "Version 3.2.1 — Aug 2026"
        .replace(/\b(?:added|new)\s+(?:this\s+week|recently|today)\b/gi, "") // "New ✨ — added this week"
        // Edge Case 5: Scrub live countdown clocks
        .replace(
          /\b(?:ends?|expires?|hurry|offer|sale|deal)\s+(?:in\s+)?(?:\d+\s*(?:d|days?|h|hrs?|hours?|m|mins?|minutes?|s|secs?|seconds?)\s*)+\b/gi,
          "",
        )
        .replace(/\b\d{1,2}:\d{2}:\d{2}\b/g, "")
        // Layer 3: Vanity Metric Normalization — replaces dynamic counters with [METRIC_COUNTER]
        // Eliminates false-positive diff alerts caused by live signup counters, API call totals, and uptime guarantees.
        // Requires explicit social proof keywords so plan limits ("up to 5 users", "10 team members included") are never erased!
        .replace(
          /\b(?:join(?:ed by)?|trusted by|loved by|powering|serving|more than)\s+(?:over\s+)?\d[\d,\.]*[kmbt\+]*(?:\s*(?:\+|plus))?\s+(?:teams?|users?|companies|customers|developers?|businesses|enterprises|organizations?|clients?|members?|creators?)\b/gi,
          "[METRIC_COUNTER]",
        )
        .replace(
          /\b(?:over\s+)?\d[\d,\.]*[kmbt\+]*(?:\s*(?:\+|plus))?\s+(?:api calls|events|messages|transactions|requests|stars|downloads|reviews|deployments|impressions)\b/gi,
          "[METRIC_COUNTER]",
        )
        .replace(
          /\b\d{1,3}(?:\.\d+)?%\s*(?:uptime|sla|availability|satisfaction|csat)\b/gi,
          "[METRIC_COUNTER]",
        )
        .replace(/\bv\d+\.\d+(?:\.\d+)?\b/g, "") // version strings like "v2.1.0"
        // ISO 8601 timestamps & UTC date strings
        .replace(
          /\b\d{4}[-/]\d{2}[-/]\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?\b/g,
          "",
        )
        // Unix epochs (seconds or milliseconds)
        .replace(/\b1[678]\d{8,11}\b/g, "")
        // Formatted dates with timezones (e.g. "Sep 19, 2026 5:38 AM UTC")
        .replace(
          /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}(?:\s+at\s+|\s+)\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]m)?(?:\s+[a-z]{2,4})?\b/gi,
          "",
        )
        // Standalone hashed CSS / build classes
        .replace(/\b(?:css|sc|jsx|style)[-_][a-zA-Z0-9_-]{5,}\b/g, "")
        .replace(/\b[a-zA-Z0-9_-]+__[a-zA-Z0-9_-]{5,}\b/g, "")
        // Number normalization: strip comma digit-group separators so 10,000 === 10000
        .replace(/\b(\d{1,3})(?:,(\d{3}))+\b/g, (match) =>
          match.replace(/,/g, ""),
        )
        .replace(/^\[METRIC_COUNTER\](?:\s*\[METRIC_COUNTER\])*$/g, "")
        .trim(),
    )
    .filter((line) => line.length > 0);

  return cleanLines
    .filter((line, idx) => idx === 0 || line !== cleanLines[idx - 1])
    .join("\n")
    .slice(0, 30000); // Clamp to 30KB max text length to preserve isolate memory
}

export function isSoft404Content(rawHtml: string, cleanText: string): boolean {
  if (!rawHtml && !cleanText) return false;
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(rawHtml || "");
  const pageTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]).trim() : "";
  const h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(rawHtml || "");
  const h1Text = h1Match
    ? decodeHtmlEntities(h1Match[1].replace(/<[^>]+>/g, " ")).trim()
    : "";

  const notFoundRegex =
    /(?:(?<![\$,\d])\b404\b(?![\d,])|page\s*not\s*found|path\s*not\s*found|page\s*doesn't\s*exist|no\s*longer\s*exists|has\s*been\s*moved|resource\s*not\s*found)/i;
  const titleIndicates404 = notFoundRegex.test(pageTitle);
  const h1Indicates404 = notFoundRegex.test(h1Text);

  return (
    (cleanText.length < 800 && notFoundRegex.test(cleanText)) ||
    ((titleIndicates404 || h1Indicates404) &&
      (cleanText.length < 3000 || notFoundRegex.test(cleanText.slice(0, 1000))))
  );
}

/**
 * Edge Case 2: Detects anti-bot challenge and verification pages (Cloudflare Turnstile, DataDome,
 * PerimeterX/HUMAN, Akamai, AWS WAF, etc.) across both raw HTML and browser-rendered text.
 * Requires genuine challenge indicator copy or small challenge wrappers, avoiding false positives on sites embedding SDKs.
 */
export function isBotChallengeContent(content: string): boolean {
  if (!content) return false;
  const isCfChallenge =
    (content.includes("cf-browser-verification") ||
      content.includes("cf-turnstile") ||
      content.includes("_cf_chl")) &&
    (content.includes("Just a moment...") ||
      content.includes("Attention Required! | Cloudflare") ||
      content.length < 25000);

  const isDataDomeChallenge =
    (content.includes("datadome.js") ||
      content.includes("captcha-delivery.com") ||
      content.includes("geo.captcha-delivery.com")) &&
    (content.includes("DataDome") ||
      content.includes("captcha") ||
      content.length < 25000);

  const isPerimeterXChallenge =
    (content.includes("_pxCheck") ||
      content.includes("px-captcha") ||
      content.includes("px-client") ||
      content.includes("client.perimeterx.net")) &&
    (content.includes("Human Verification") ||
      content.includes("Access to this page has been denied") ||
      content.length < 25000);

  const isWafOrGenericChallenge =
    content.length < 25000 &&
    (content.includes("awswaf") ||
      content.includes("challenge.js") ||
      /(?:verify you are human|please verify your browser|security check to access|robot or human|enable javascript and cookies to continue|access denied.*automated access)/i.test(
        content,
      ));

  return (
    isCfChallenge ||
    isDataDomeChallenge ||
    isPerimeterXChallenge ||
    isWafOrGenericChallenge
  );
}

/**
 * Detects client-side runtime errors and hydration crashes (Next.js client exceptions,
 * Linear SPA load errors, 502/503 error text) across both raw HTML and extracted text.
 */
export function isClientCrashContent(rawHtml: string, cleanText: string): boolean {
  if (!rawHtml && !cleanText) return false;
  const combined = `${(rawHtml || "").slice(0, 5000)} ${(cleanText || "").slice(0, 3000)}`;
  return (
    /application error:\s*a client-side exception has occurred/i.test(combined) ||
    /this page couldn['’]t load/i.test(combined) ||
    /an unexpected error has occurred/i.test(combined) ||
    /502 bad gateway/i.test(combined) ||
    /503 service unavailable/i.test(combined) ||
    /504 gateway timeout/i.test(combined)
  );
}

