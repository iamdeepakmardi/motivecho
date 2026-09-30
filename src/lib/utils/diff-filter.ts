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
  /\b(?:we use cookies|cookie policy|manage cookies|accept (?:all )?cookies|essential cookies|strictly necessary cookies|by continuing to browse|consent to our use of cookies)\b/i;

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
  if (/^@(?:font-face|import|keyframes)\b/i.test(trimmed)) return true;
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
  if (
    /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?\s*(?:[ap]m)?(?:\s+[a-z]{2,4})?)?$/i.test(
      trimmed,
    )
  ) {
    return true;
  }
  return false;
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

  if (isClientCrashContent(currentText)) {
    return {
      hasMeaningfulChange: false,
      addedLines: [],
      removedLines: [],
      jaccardSimilarity: 1,
      suppressionReason: "Client-side runtime error or crash on current page",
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
  for (const line of currLines) {
    if (!prevSet.has(line) && line.length > 20 && !isVolatileLine(line)) {
      addedLines.push(line);
    }
  }
  for (const line of prevLines) {
    if (!currSet.has(line) && line.length > 20 && !isVolatileLine(line)) {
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
