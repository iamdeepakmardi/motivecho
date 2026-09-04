/**
 * Cloudflare Browser Rendering Free Tier Budget Manager
 *
 * Cloudflare Free Tier includes 10 minutes (600 seconds) of browser time per day.
 * This budget tracker tracks usage across the UTC day and signals when to
 * gracefully fallback to fast HTTP fetch or external screenshot providers
 * before exhausting the daily Cloudflare browser hours quota.
 */

const MAX_DAILY_BROWSER_SECONDS = 540; // 9 minutes (safely below 600s ceiling)

interface DailyUsageRecord {
  dateStr: string;
  secondsUsed: number;
  browserRunsCount: number;
}

declare global {
  var _browserBudgetRecord: DailyUsageRecord | undefined;
}

function getTodayUtcString(): string {
  return new Date().toISOString().split("T")[0];
}

function getUsageRecord(): DailyUsageRecord {
  const today = getTodayUtcString();
  if (!globalThis._browserBudgetRecord || globalThis._browserBudgetRecord.dateStr !== today) {
    globalThis._browserBudgetRecord = {
      dateStr: today,
      secondsUsed: 0,
      browserRunsCount: 0,
    };
  }
  return globalThis._browserBudgetRecord;
}

export const BrowserBudgetManager = {
  /**
   * Checks if browser rendering is currently permitted within today's quota.
   */
  canUseBrowser(): { allowed: boolean; remainingSeconds: number; runsToday: number } {
    const record = getUsageRecord();
    const remaining = Math.max(0, MAX_DAILY_BROWSER_SECONDS - record.secondsUsed);
    return {
      allowed: remaining > 15, // Require at least 15s remaining to start a new browser session
      remainingSeconds: remaining,
      runsToday: record.browserRunsCount,
    };
  },

  /**
   * Records elapsed browser execution seconds.
   */
  recordUsage(elapsedSeconds: number): void {
    const record = getUsageRecord();
    record.secondsUsed += Math.max(0, elapsedSeconds);
    record.browserRunsCount += 1;
    console.log(
      `[Browser Budget] Used ${elapsedSeconds.toFixed(1)}s today. Total: ${record.secondsUsed.toFixed(1)}s / ${MAX_DAILY_BROWSER_SECONDS}s (${record.browserRunsCount} runs).`,
    );
  },
};
