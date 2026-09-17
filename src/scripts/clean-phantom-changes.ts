/**
 * clean-phantom-changes.ts
 *
 * Utility script to detect and optionally remove phantom change records
 * from the database. A phantom change is one where:
 *
 *   1. The before/after screenshot URLs point to identical images (same path/hash),
 *      OR both screenshots are missing.
 *   2. The text difference (before vs after snippet) is solely whitespace formatting.
 *   3. The change title/explanation contains only ephemeral patterns (timestamps,
 *      cookie notices, etc.) that should have been filtered at crawl time.
 *
 * Usage:
 *   DRY_RUN=true ts-node src/scripts/clean-phantom-changes.ts    # preview only
 *   DRY_RUN=false ts-node src/scripts/clean-phantom-changes.ts   # mark as reviewed
 *
 * Environment variables required (copy from .env.local):
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 */

import { createClient } from "@supabase/supabase-js";

// -------------------------------------------------------------------------
// Config
// -------------------------------------------------------------------------
const DRY_RUN =
  process.env.DRY_RUN !== "false" &&
  !process.argv.includes("--no-dry-run") &&
  !process.argv.includes("--execute");
// Shorthand: `ts-node script.ts --dry-run` (default) or `ts-node script.ts --execute` / `DRY_RUN=false`
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
// Max age of change records to inspect (default: 30 days)
const MAX_AGE_DAYS = Number(process.env.MAX_AGE_DAYS || 30);

/** Ephemeral patterns in change text that indicate a phantom diff */
const EPHEMERAL_PATTERNS: RegExp[] = [
  // Phase 1 patterns
  /updated?\s+\d+\s+(?:second|minute|hour|day|week|month)s?\s+ago/i,
  /last\s+updated\s+(?:on\s+)?[\w,\s]+\d{4}/i,
  /(?:©|copyright)\s+\d{4}(?:[-–]\d{4})?/i,
  /cookie\s+(?:consent|banner|notice|policy)/i,
  /accept\s+(?:all\s+)?cookies/i,
  /gdpr|privacy\s+policy\s+updated/i,
  // Phase 2: extended timestamp patterns (Block 1E)
  /\bQ[1-4]\s+\d{4}\b/i, // "Q3 2026 Roadmap"
  /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}\b/i, // "September 2026"
  /\bVersion\s+[\d.]+(?:\s*[-–]\s*[\w\s]+\d{4})?\b/i, // "Version 3.2.1 — Aug 2026"
  /\bv\d+\.\d+(?:\.\d+)?\b/i, // version strings like "v2.1.0"
  /\bjoin\s+[\d,\.]+[km+]*\s+(?:teams?|users?|companies|customers)\b/i, // "Join 50,000+ teams"
  // Phase 2: social proof / geo noise
  /\b(?:g2|capterra|trustpilot)\s+(?:rating|stars?|reviews?)/i,
  /\b(?:intercom|zendesk|tidio|freshdesk|helpscout)\b/i, // chat widget content
  /nonce="[^"]*"/i, // CSP nonce rotation
  /radix-:|headlessui-|floating-ui-/i, // Radix/Headless UI volatile IDs
];

/** Check if text difference is solely ephemeral / whitespace-only */
function isEphemeralOrWhitespaceDiff(before: string, after: string): boolean {
  // Normalize whitespace and compare
  const normBefore = before.replace(/\s+/g, " ").trim();
  const normAfter = after.replace(/\s+/g, " ").trim();
  if (normBefore === normAfter) return true;

  // Check if the combined diff text matches ephemeral patterns
  const combinedDiff = `${normBefore} ${normAfter}`;
  return EPHEMERAL_PATTERNS.some((re) => re.test(combinedDiff));
}

/**
 * Infrastructure-type guard: suppress changes where before/after snippets differ
 * only in a small number of sitemap URL entries (<= 5 URL delta).
 * These minor sitemap additions are tracked internally but shouldn't surface as
 * high-visibility change records.
 */
function isMinorInfrastructureChange(
  type: string,
  before: string,
  after: string,
): boolean {
  if (type !== "infrastructure") return false;
  const countLocs = (text: string) => (text.match(/<loc>/gi) || []).length;
  const delta = Math.abs(countLocs(after) - countLocs(before));
  return delta <= 5;
}

/** Naive check: if before and after screenshot paths are identical or missing */
function isIdenticalOrMissingScreenshots(
  beforeUrl: string | null,
  afterUrl: string | null,
): boolean {
  if (!beforeUrl && !afterUrl) return true;
  if (!beforeUrl || !afterUrl) return false;
  // Compare filenames/paths; Supabase URLs contain the storage path
  return beforeUrl === afterUrl;
}

// -------------------------------------------------------------------------
// Main
// -------------------------------------------------------------------------
async function main() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error(
      "[clean-phantom-changes] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
    );
    process.exit(1);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  const since = new Date(
    Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  console.log(
    `[clean-phantom-changes] Scanning changes since ${since} (DRY_RUN=${DRY_RUN})`,
  );

  // Fetch recent unreviewed changes
  const { data: changes, error } = await supabase
    .from("changes")
    .select(
      "id, type, title, before, after, before_screenshot_url, after_screenshot_url, detected_at, reviewed",
    )
    .gte("detected_at", since)
    .eq("reviewed", false)
    .order("detected_at", { ascending: false })
    .limit(500);

  if (error) {
    console.error("[clean-phantom-changes] Failed to fetch changes:", error);
    process.exit(1);
  }

  if (!changes || changes.length === 0) {
    console.log("[clean-phantom-changes] No unreviewed changes found.");
    return;
  }

  console.log(
    `[clean-phantom-changes] Inspecting ${changes.length} change(s)…`,
  );

  const phantomIds: string[] = [];

  for (const change of changes) {
    const isPhantom =
      isIdenticalOrMissingScreenshots(
        change.before_screenshot_url,
        change.after_screenshot_url,
      ) ||
      isEphemeralOrWhitespaceDiff(change.before || "", change.after || "") ||
      isMinorInfrastructureChange(
        change.type || "",
        change.before || "",
        change.after || "",
      );

    if (isPhantom) {
      phantomIds.push(change.id);
      console.log(
        `  [PHANTOM] id=${change.id} type=${change.type} title="${change.title}" detected_at=${change.detected_at}`,
      );
    }
  }

  console.log(
    `\n[clean-phantom-changes] Found ${phantomIds.length} phantom change(s) out of ${changes.length}.`,
  );

  if (phantomIds.length === 0) {
    console.log("[clean-phantom-changes] Nothing to clean.");
    return;
  }

  if (DRY_RUN) {
    console.log(
      "[clean-phantom-changes] DRY_RUN=true — no changes written. Re-run with DRY_RUN=false to mark them reviewed.",
    );
    return;
  }

  // Mark phantom changes as reviewed so they don't surface in the dashboard
  const { error: updateError } = await supabase
    .from("changes")
    .update({ reviewed: true })
    .in("id", phantomIds);

  if (updateError) {
    console.error(
      "[clean-phantom-changes] Failed to mark changes reviewed:",
      updateError,
    );
    process.exit(1);
  }

  console.log(
    `[clean-phantom-changes] ✓ Marked ${phantomIds.length} phantom change(s) as reviewed.`,
  );
}

main().catch((err) => {
  console.error("[clean-phantom-changes] Unhandled error:", err);
  process.exit(1);
});
