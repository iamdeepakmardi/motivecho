/**
 * Noise-Suppression Diff Engine
 * Ported directly from legacy/workers/crawler/src/index.ts (lines 343-450).
 *
 * Provides multi-stage filtering to eliminate ephemeral/insignificant changes:
 * 1. Line-block tokenization (>20 chars).
 * 2. Jaccard token similarity (>97% suppression unless high-intent keywords changed).
 * 3. Structural-only diff suppression (URLs, build hashes, version numbers).
 * 4. Fuzzy user/counter delta suppression (<20% numeric flux).
 */

export const HIGH_INTENT_RE =
  /[\$€£₹]|\b(?:pric(?:ing|e|es)?|plans?|tiers?|months?|years?|annual|free|enterprise|pro|starter)\b|\b(?:feat(?:ure|ures)?|launch(?:ed|es|ing)?|announc(?:ed|ing|ement)?|introduc(?:ed|ing)?|integrat(?:ion|ions|ed|es)?|changelog|capabilities|capability|api|sdk|webhooks?|sso|scim|compliance|soc\s*2|hipaa|deprecat(?:ed|ing|ion)?|preview|rollout|(?:public|closed|in)[- ]beta)\b/i;

/**
 * Concrete numeric pricing, plan limits, and tier definitions that strictly override
 * visual comparison thresholds (<0.8% screen pixel delta).
 */
export const PRICING_AND_LIMITS_RE =
  /(?:[\$€£₹]\s*\d|\d\s*[\$€£₹]|\b\d+[\d,\.]*\s*(?:usd|eur|gbp|inr|cad|aud)\b|\b\d+\s*(?:seats?|users?|members?|credits?|tokens?|queries|requests?|events?|gb|tb|projects?|domains?)\b|\b(?:free|starter|pro|growth|enterprise|business)\s+(?:plan|tier)\b|^\s*\d{1,5}(?:\.\d{2})?\s*\/\s*(?:mo|month|yr|year|seat|user|dev)\b)/i;

export const URL_OR_VERSION_RE =
  /^(?:https?:\/\/\S+|v\d+\.\d+(?:\.[\d.]*)*|\d+\.\d+\.\d+[\d.]*|\d{10,})$/i;

export const COUNTER_RE =
  /\b(\d[\d,\.]*[KMBkm]?)\s*(users?|teams?|companies|customers)/gi;

export interface DiffResult {
  hasMeaningfulChange: boolean;
  addedLines: string[];
  removedLines: string[];
  jaccardSimilarity: number;
  suppressionReason?: string;
  isHighIntent: boolean;
  isAuthoritativePricingChange: boolean;
}

export function parseCounterNumber(raw: string): number {
  const normalized = raw.replace(/,/g, "").trim();
  const match = normalized.match(/^(\d+(?:\.\d+)?)([KMBkm])?$/i);
  if (!match) return Number(normalized) || 0;
  const val = Number(match[1]);
  const suffix = match[2]?.toUpperCase();
  const multiplier =
    suffix === "K"
      ? 1_000
      : suffix === "M"
        ? 1_000_000
        : suffix === "B"
          ? 1_000_000_000
          : 1;
  return val * multiplier;
}

export function extractCounters(text: string): number[] {
  const nums: number[] = [];
  const re = new RegExp(COUNTER_RE.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    nums.push(parseCounterNumber(m[1]));
  }
  return nums;
}

export const VOLATILE_LINE_RE =
  /^(?:(?:https?:\/\/\S+)|(?:v\d+\.\d+[\d.]*|\d+\.\d+\.\d+[\d.]*|\d{10,})|(?:\d{4}[-/]\d{2}[-/]\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?)|(?:(?:css|sc|jsx|style)[-_][a-zA-Z0-9_-]+)|(?:[a-f0-9]{24,64})|(?:\w+__\w{5,}))$/i;

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const RELATIVE_TIME_RE =
  /^(?:(?:posted|updated|published|edited|active|seen|last seen|joined)\s+)?\d+\s+(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?)\s+ago$/i;

export const RELATIVE_TIME_SHORT_RE =
  /^(?:just now|a moment ago|yesterday|today|right now)$/i;

export const COPYRIGHT_RE =
  /^(?:©|&copy;|\(c\)|copyright)\s*(?:\d{4}\s*[-–—]\s*)?\d{4}\b.*$/i;

export const COOKIE_DISCLAIMER_RE =
  /\b(?:we use (?:third-party |strictly necessary )?cookies|cookie (?:policy|notice|preferences|settings|banner)|manage cookies|accept (?:all )?cookies|reject (?:all )?cookies|essential cookies|strictly necessary cookies|by continuing to browse|consent to (?:our use of )?cookies|legally-required cookie banner|single in-house cookie|no data is sent to a third party|cookies that are categorised as|stored on your browser as they are essential|to stop your information being shared|preferences, and show personalised ads|third-party cookies operate and handle your data|cookie-policy|opt-out of cookies|sets? (?:this|the|an?)\b.*?\bcookie|this cookie|the cookie\b|cookie is (?:used|set)|cookies? (?:used|set) by|cookies are (?:used|required)|cookie consent (?:state|preferences?)|(?:analytical|performance|advertisement|functional|necessary|uncategorised) cookies|always active|opt-out preference|banner closes automatically|no cookies to display|cookie used to|description is currently not available)\b/i;

export const COOKIE_BUTTONS_RE =
  /^(?:(?:cancel|do not share my information|do not sell my info(?:rmation)?|reject all|accept all|save my preferences|save preferences|manage preferences|cookie settings)\s*)+$/i;

export const COOKIE_DURATION_RE =
  /^\d+\s+(?:years?|months?|weeks?|days?|hours?|minutes?|seconds?)(?:\s+\d+\s+(?:months?|weeks?|days?|hours?|minutes?|seconds?))*$/i;

export const COOKIE_TOKEN_RE =
  /^(?:__[A-Za-z0-9_-]+|[A-Z0-9_]{15,}|[a-zA-Z0-9_:-]{20,})$/;

export const CODE_OR_HYDRATION_LEAK_RE =
  /(?:self\.__next_f|vinext\.navigationRuntime|bootstrap\.rsc|\.rsc\.push|Object\.defineProperty|Object\.getOwnPropertyDescriptor|MdxJsReact|useMDXComponents|_jsx_runtime|<astro-island|strapi-provider|strapiapp\.com|Loading draft mode toggle)/i;

export const CLIENT_CRASH_RE =
  /\b(?:application error:\s*a client-side exception has occurred|this page couldn['’]t load|an unexpected error has occurred|502 bad gateway|503 service unavailable|504 gateway timeout)\b/i;

export function isClientCrashContent(text: string): boolean {
  if (!text) return false;
  return CLIENT_CRASH_RE.test(text);
}

export const NON_ENGLISH_LOCALE_MARKERS = [
  // Japanese Kanji/Hiragana/Katakana characters (requires at least 6 CJK characters to prevent false positives on single loanwords)
  /(?:[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff][\s\S]*?){6}/,
  // Dutch common locale words
  /\b(?:tarieven en kosten|financieele infrastructuur|financiële infrastructuur|maak gebruik van|eenvoudige pay-as-you-go)\b/i,
  // Swedish common locale words
  /\b(?:finansiell infrastruktur|ökade intäkter|global bnp|ta emot betalningar)\b/i,
  // German common locale words
  /\b(?:preise und gebühren|finanzielle infrastruktur|umsatz steigern)\b/i,
  // French common locale words
  /\b(?:tarifs et frais|infrastructure financière|développez vos revenus)\b/i,
];

export function isLocaleFlapping(prev: string, curr: string): boolean {
  if (!prev || !curr) return false;
  const prevHasMarker = NON_ENGLISH_LOCALE_MARKERS.some((re) => re.test(prev));
  const currHasMarker = NON_ENGLISH_LOCALE_MARKERS.some((re) => re.test(curr));
  return prevHasMarker !== currHasMarker;
}

export function isVolatileLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;

  if (CODE_OR_HYDRATION_LEAK_RE.test(trimmed)) return true;
  if (CLIENT_CRASH_RE.test(trimmed)) return true;

  // Never treat explicit currency or pricing lines as volatile
  if (
    /(?:[\$€£₹]\s*\d|\d\s*[\$€£₹]|\b\d+[\d,\.]*\s*(?:usd|eur|gbp|inr|cad|aud)\b)/i.test(
      trimmed,
    ) ||
    /^\d{1,5}(?:\.\d{2})?(?:\s*\/\s*(?:mo|month|yr|year|seat|user|dev))?$/i.test(
      trimmed,
    )
  ) {
    return false;
  }

  if (
    trimmed === "[METRIC_COUNTER]" ||
    trimmed.replace(/\[METRIC_COUNTER\]/g, "").trim() === ""
  ) {
    return true;
  }
  if (trimmed.startsWith("[spa_fingerprint:")) return true;
  if (/^@(?:font-face|import|keyframes|layer|media)\b/i.test(trimmed)) return true;
  if (trimmed.includes("font-display:") || trimmed.includes("font-family:")) return true;
  if (/data:font\/(?:woff2?|ttf|otf)/i.test(trimmed)) return true;
  if (/base64,[A-Za-z0-9+/=]{30,}/.test(trimmed)) return true;
  if (CODE_OR_HYDRATION_LEAK_RE.test(trimmed)) return true;
  if (CLIENT_CRASH_RE.test(trimmed)) return true;
  if (VOLATILE_LINE_RE.test(trimmed)) return true;
  if (UUID_RE.test(trimmed)) return true;
  if (RELATIVE_TIME_RE.test(trimmed) || RELATIVE_TIME_SHORT_RE.test(trimmed))
    return true;
  if (COPYRIGHT_RE.test(trimmed)) return true;
  if (COOKIE_DISCLAIMER_RE.test(trimmed)) return true;
  if (COOKIE_BUTTONS_RE.test(trimmed)) return true;
  if (COOKIE_DURATION_RE.test(trimmed)) return true;
  if (COOKIE_TOKEN_RE.test(trimmed)) return true;

  // Leaked CSS rules, Tailwind variables, Radix selectors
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
    trimmed.includes("ProductIcon--") ||
    trimmed.includes("!important") ||
    trimmed.includes("::placeholder") ||
    trimmed.includes(".w-input") ||
    /^\.w-[a-z0-9_-]+/i.test(trimmed)
  ) {
    return true;
  }
  if (
    /^[.#:*[\]\w,-]+\s*\{/i.test(trimmed) ||
    /^(?:::backdrop|\*|body|html|:root)\b/i.test(trimmed)
  ) {
    if (trimmed.includes(":") && (trimmed.includes(";") || trimmed.includes("}"))) {
      return true;
    }
  }
  if (
    /\b(?:background-color|box-sizing|border-radius|font-size|line-height|text-align|margin-top|padding-left|z-index|pointer-events|transform|animation|transition)\s*:/i.test(
      trimmed,
    ) &&
    (trimmed.includes(";") || trimmed.includes("}"))
  ) {
    return true;
  }

  // Leaked or truncated HTML / SVG / Webflow tags
  if (
    /^<[a-z0-9_-]+/i.test(trimmed) ||
    /<\/[a-z0-9_-]+>$/i.test(trimmed) ||
    trimmed.includes("<path ") ||
    trimmed.includes("<svg ") ||
    trimmed.includes("</svg>") ||
    trimmed.includes("<astro-island")
  ) {
    return true;
  }
  if (/\bd=["'][Mm][^"']{5,}/i.test(trimmed) || /\bd=["']M/i.test(trimmed)) {
    return true;
  }
  if (
    trimmed.includes("data-wf-") ||
    (/\b(?:class|id|data-[a-z0-9_-]+|aria-[a-z0-9_-]+|style)=["']/i.test(trimmed) &&
      (trimmed.includes("<") || trimmed.includes(">") || trimmed.includes("SiteMobileMenuSection") || trimmed.includes("RefreshedNavigation")))
  ) {
    return true;
  }

  // Leaked JSON CMS / Hydration state (Strapi, Sanity, Contentlayer, Next.js)
  if (
    (trimmed.includes('\\"_key\\"') ||
      trimmed.includes('\\"_type\\"') ||
      trimmed.includes('\\"_id\\"') ||
      trimmed.includes('\\"provider\\"') ||
      trimmed.includes('\\"documentId\\"') ||
      trimmed.includes('\\"snippet_code\\"') ||
      trimmed.includes('\\"sidePanelContent\\"') ||
      trimmed.includes('\\"changelogEntry\\"') ||
      trimmed.includes('\\"children\\":[')) &&
    (trimmed.includes("\\\"") || trimmed.includes("{") || trimmed.includes("}"))
  ) {
    return true;
  }
  if (
    (trimmed.startsWith("[{") || trimmed.startsWith('{"') || trimmed.includes('"node":[')) &&
    (trimmed.includes('"_key":') ||
      trimmed.includes('"_type":') ||
      trimmed.includes('"_id":') ||
      trimmed.includes('"provider":') ||
      trimmed.includes('"canonicalSlug":') ||
      trimmed.includes('"cl-entry:') ||
      trimmed.includes('"cl-year:'))
  ) {
    return true;
  }

  // Marketing release update counters & adjectives (e.g. "14 show-stopping updates")
  if (
    /\b\d+\s+(?:show-stopping|spectacular|mind-blowing|earth-shattering|game-changing|jaw-dropping|awe-inspiring|groundbreaking)\s+updates\b/i.test(
      trimmed,
    )
  ) {
    return true;
  }

  if (
    /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?\s*(?:[ap]m)?(?:\s+[a-z]{2,4})?)?$/i.test(
      trimmed,
    ) ||
    /^\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*,?\s+\d{4}$/i.test(
      trimmed,
    )
  ) {
    return true;
  }
  return false;
}

export function normalizeLinePunctuation(str: string): string {
  return str
    .replace(/[\u2018\u2019]/g, "'") // curly single quotes
    .replace(/[\u201C\u201D]/g, '"') // curly double quotes
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F]/g, " ") // non-breaking & thin spaces
    .replace(/\s*[\u2010-\u2015\u2212-]+\s*/g, " - ") // normalize all hyphens & dashes with consistent spacing
    .replace(/[,;]/g, "") // ignore comma and semicolon shifts (e.g. Oxford comma)
    .replace(/\s+/g, " ")
    .trim();
}

export function computeFilteredDiff(
  previousText: string | null | undefined,
  currentText: string | null | undefined,
): DiffResult {
  const addedLines: string[] = [];
  const removedLines: string[] = [];

  if (!previousText) {
    // Initial crawl or brand new page: baseline capture, NEVER a change
    return {
      hasMeaningfulChange: false,
      addedLines: [],
      removedLines: [],
      jaccardSimilarity: 1,
      suppressionReason:
        "Initial baseline crawl (no previous snapshot to compare against)",
      isHighIntent: false,
      isAuthoritativePricingChange: false,
    };
  }

  if (!currentText || currentText.trim().length === 0) {
    return {
      hasMeaningfulChange: false,
      addedLines: [],
      removedLines: [],
      jaccardSimilarity: 1,
      suppressionReason: "Empty current crawl content (extraction failure)",
      isHighIntent: false,
      isAuthoritativePricingChange: false,
    };
  }

  if (isClientCrashContent(currentText) || isClientCrashContent(previousText)) {
    return {
      hasMeaningfulChange: false,
      addedLines: [],
      removedLines: [],
      jaccardSimilarity: 1,
      suppressionReason: isClientCrashContent(currentText)
        ? "Client-side runtime error or crash on current page"
        : "Recovery from client-side runtime error on previous page",
      isHighIntent: false,
      isAuthoritativePricingChange: false,
    };
  }

  if (isLocaleFlapping(previousText, currentText)) {
    return {
      hasMeaningfulChange: false,
      addedLines: [],
      removedLines: [],
      jaccardSimilarity: 0,
      suppressionReason:
        "Multi-region geo-IP translation flapping (Dutch/Swedish/Japanese vs English)",
      isHighIntent: false,
      isAuthoritativePricingChange: false,
    };
  }

  const prevLines = previousText
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const currLines = currentText
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const prevSet = new Set(prevLines);
  const currSet = new Set(currLines);
  const prevPunctSet = new Set(prevLines.map(normalizeLinePunctuation));
  const currPunctSet = new Set(currLines.map(normalizeLinePunctuation));

  // Critical fix: allow short lines (<21 chars) if they contain pricing digits, currency symbols, or high-intent keywords!
  const keepLine = (l: string) =>
    (l.length > 20 || /\d|[\$€£₹]/.test(l) || HIGH_INTENT_RE.test(l)) &&
    !isVolatileLine(l);

  for (const line of currLines) {
    const norm = normalizeLinePunctuation(line);
    if (!prevSet.has(line) && !prevPunctSet.has(norm) && keepLine(line)) {
      addedLines.push(line);
    }
  }
  for (const line of prevLines) {
    const norm = normalizeLinePunctuation(line);
    if (!currSet.has(line) && !currPunctSet.has(norm) && keepLine(line)) {
      removedLines.push(line);
    }
  }

  // Jaccard token similarity — suppress negligible copy flux
  const prevTokens = new Set(previousText.toLowerCase().split(/\s+/));
  const currTokens = new Set(currentText.toLowerCase().split(/\s+/));
  const intersection = [...prevTokens].filter((t) => currTokens.has(t)).length;
  const union = new Set([...prevTokens, ...currTokens]).size;
  const jaccardSimilarity = union > 0 ? intersection / union : 1;

  const diffHasHighIntent =
    addedLines.some((l) => HIGH_INTENT_RE.test(l)) ||
    removedLines.some((l) => HIGH_INTENT_RE.test(l));

  const isAuthoritativePricingChange =
    addedLines.some((l) => PRICING_AND_LIMITS_RE.test(l)) ||
    removedLines.some((l) => PRICING_AND_LIMITS_RE.test(l));

  if (jaccardSimilarity >= 0.97 && !diffHasHighIntent) {
    return {
      hasMeaningfulChange: false,
      addedLines,
      removedLines,
      jaccardSimilarity,
      suppressionReason: `High Jaccard similarity (${(jaccardSimilarity * 100).toFixed(1)}%) with no high-intent keywords`,
      isHighIntent: false,
      isAuthoritativePricingChange: false,
    };
  }

  // Structural-only diff guard (URLs, deployment hashes, version tags)
  const structuralOnlyDiff =
    addedLines.length > 0 &&
    removedLines.length > 0 &&
    addedLines.every((l) => URL_OR_VERSION_RE.test(l.trim())) &&
    removedLines.every((l) => URL_OR_VERSION_RE.test(l.trim()));

  if (structuralOnlyDiff && !diffHasHighIntent) {
    return {
      hasMeaningfulChange: false,
      addedLines,
      removedLines,
      jaccardSimilarity,
      suppressionReason: "Structural-only diff (URLs/versions)",
      isHighIntent: false,
      isAuthoritativePricingChange: false,
    };
  }

  // Counter-change guard (<20% delta)
  const isCounterLine = (l: string) =>
    /\b(\d[\d,\.]*[KMBkm]?)\s*(users?|teams?|companies|customers)/i.test(l);

  const isOnlyCounterChange =
    addedLines.length > 0 &&
    removedLines.length > 0 &&
    addedLines.every(isCounterLine) &&
    removedLines.every(isCounterLine);

  if (isOnlyCounterChange) {
    const prevCounters = extractCounters(removedLines.join(" "));
    const currCounters = extractCounters(addedLines.join(" "));
    if (
      prevCounters.length === currCounters.length &&
      prevCounters.length > 0
    ) {
      const allSmall = prevCounters.every(
        (p, i) => Math.abs(currCounters[i] - p) / (p || 1) < 0.2,
      );
      if (allSmall) {
        return {
          hasMeaningfulChange: false,
          addedLines,
          removedLines,
          jaccardSimilarity,
          suppressionReason: "Counter-only change (<20% numeric delta)",
          isHighIntent: false,
          isAuthoritativePricingChange: false,
        };
      }
    }
  }

  // Zero-addition guard: if nothing was added and no high-intent content was removed, suppress change
  if (addedLines.length === 0 && !diffHasHighIntent) {
    return {
      hasMeaningfulChange: false,
      addedLines,
      removedLines,
      jaccardSimilarity,
      suppressionReason: "Zero added lines with no high-intent content changed",
      isHighIntent: false,
      isAuthoritativePricingChange: false,
    };
  }

  const hasChange = addedLines.length > 0 || removedLines.length > 0;

  return {
    hasMeaningfulChange: hasChange,
    addedLines,
    removedLines,
    jaccardSimilarity,
    isHighIntent: diffHasHighIntent,
    isAuthoritativePricingChange,
  };
}
