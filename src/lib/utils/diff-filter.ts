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

export const URL_OR_VERSION_RE =
  /^(?:https?:\/\/\S+|v?\d+\.\d+[\d.]*|\d{10,})$/;

export const COUNTER_RE =
  /\b(\d[\d,\.]*[KMBkm]?)\s*(users?|teams?|companies|customers)/gi;

export interface DiffResult {
  hasMeaningfulChange: boolean;
  addedLines: string[];
  removedLines: string[];
  jaccardSimilarity: number;
  suppressionReason?: string;
  isHighIntent: boolean;
}

export function extractCounters(text: string): number[] {
  const nums: number[] = [];
  const re = new RegExp(COUNTER_RE.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const raw = m[1]
      .replace(/,/g, "")
      .replace(/k$/i, "000")
      .replace(/m$/i, "000000")
      .replace(/b$/i, "000000000");
    nums.push(Number(raw));
  }
  return nums;
}

export const VOLATILE_LINE_RE =
  /^(?:(?:https?:\/\/\S+)|(?:v?\d+\.\d+[\d.]*|\d{10,})|(?:\d{4}[-/]\d{2}[-/]\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?)|(?:(?:css|sc|jsx|style)[-_][a-zA-Z0-9_-]+)|(?:[a-f0-9]{24,64})|(?:\w+__\w{5,}))$/i;

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const RELATIVE_TIME_RE =
  /^(?:(?:posted|updated|published|edited|active|seen|last seen|joined)\s+)?\d+\s+(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?)\s+ago$/i;

export const RELATIVE_TIME_SHORT_RE =
  /^(?:just now|a moment ago|yesterday|today|right now)$/i;

export const COPYRIGHT_RE =
  /^(?:©|&copy;|\(c\)|copyright)\s*(?:\d{4}\s*[-–—]\s*)?\d{4}\b.*$/i;

export const COOKIE_DISCLAIMER_RE =
  /\b(?:we use cookies|cookie policy|manage cookies|accept (?:all )?cookies|essential cookies|strictly necessary cookies|by continuing to browse|consent to our use of cookies|legally-required cookie banner|single in-house cookie|no data is sent to a third party)\b/i;

export const CLIENT_CRASH_RE =
  /\b(?:application error:\s*a client-side exception has occurred|this page couldn['’]t load|an unexpected error has occurred|502 bad gateway|503 service unavailable|504 gateway timeout)\b/i;

export function isClientCrashContent(text: string): boolean {
  if (!text) return false;
  return CLIENT_CRASH_RE.test(text);
}

export function isVolatileLine(line: string): boolean {
  const trimmed = line.trim();
  if (
    trimmed === "[METRIC_COUNTER]" ||
    trimmed.replace(/\[METRIC_COUNTER\]/g, "").trim() === ""
  ) {
    return true;
  }
  if (trimmed.startsWith("[spa_fingerprint:")) return true;
  if (/^@(?:font-face|import|keyframes|layer)\b/i.test(trimmed)) return true;
  if (trimmed.includes("font-display:") || trimmed.includes("font-family:")) return true;
  if (/data:font\/(?:woff2?|ttf|otf)/i.test(trimmed)) return true;
  if (/base64,[A-Za-z0-9+/=]{30,}/.test(trimmed)) return true;
  if (/^self\.__next_f\b/i.test(trimmed)) return true;
  if (CLIENT_CRASH_RE.test(trimmed)) return true;
  if (VOLATILE_LINE_RE.test(trimmed)) return true;
  if (UUID_RE.test(trimmed)) return true;
  if (RELATIVE_TIME_RE.test(trimmed) || RELATIVE_TIME_SHORT_RE.test(trimmed))
    return true;
  if (COPYRIGHT_RE.test(trimmed)) return true;
  if (COOKIE_DISCLAIMER_RE.test(trimmed)) return true;

  // Leaked CSS rules or Tailwind variables
  if (
    trimmed.includes("--tw-") ||
    trimmed.includes("--viewport-padding") ||
    trimmed.includes("--fontFamily:")
  ) {
    return true;
  }
  if (/^[:.#][\w-]+\s*\{/i.test(trimmed)) return true;
  if (
    /\b(?:font-family|font-size|background-color|box-sizing|border-radius)\s*:/i.test(trimmed) &&
    trimmed.includes(";")
  ) {
    return true;
  }
  if (
    trimmed.includes("! tailwindcss") ||
    trimmed.includes("@layer base") ||
    trimmed.includes("@layer utilities")
  ) {
    return true;
  }

  // Leaked or truncated HTML / SVG tags and path vectors
  if (/^<[a-z0-9_-]+/i.test(trimmed) || /<\/[a-z0-9_-]+>$/i.test(trimmed)) return true;
  if (/\bd=["']M[\d.\s,-]+/i.test(trimmed)) return true;

  // Marketing release update counters & adjectives (e.g. "14 show-stopping updates")
  if (
    /\b\d+\s+(?:show-stopping|spectacular|mind-blowing|earth-shattering|game-changing|jaw-dropping|awe-inspiring|groundbreaking)\s+updates\b/i.test(
      trimmed,
    )
  ) {
    return true;
  }

  if (
    /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?\s*(?:[ap]m)?(?:\s+[a-z]{2,4})?)?$/i.test(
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

export const NON_ENGLISH_LOCALE_MARKERS = [
  // Japanese Kanji/Hiragana/Katakana characters
  /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/,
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
    };
  }

  if (!currentText) {
    return {
      hasMeaningfulChange: false,
      addedLines: [],
      removedLines: [],
      jaccardSimilarity: 1,
      suppressionReason: "Empty current crawl content",
      isHighIntent: false,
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

  for (const line of currLines) {
    const norm = normalizeLinePunctuation(line);
    if (!prevSet.has(line) && !prevPunctSet.has(norm) && line.length > 20 && !isVolatileLine(line)) {
      addedLines.push(line);
    }
  }
  for (const line of prevLines) {
    const norm = normalizeLinePunctuation(line);
    if (!currSet.has(line) && !currPunctSet.has(norm) && line.length > 20 && !isVolatileLine(line)) {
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

  if (jaccardSimilarity >= 0.97 && !diffHasHighIntent) {
    return {
      hasMeaningfulChange: false,
      addedLines,
      removedLines,
      jaccardSimilarity,
      suppressionReason: `High Jaccard similarity (${(jaccardSimilarity * 100).toFixed(1)}%) with no high-intent keywords`,
      isHighIntent: false,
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
        };
      }
    }
  }

  const hasChange = addedLines.length > 0 || removedLines.length > 0;

  return {
    hasMeaningfulChange: hasChange,
    addedLines,
    removedLines,
    jaccardSimilarity,
    isHighIntent: diffHasHighIntent,
  };
}
