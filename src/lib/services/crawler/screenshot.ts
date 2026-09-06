import { storageService, StorageUploadResult } from "../storage";
import { BrowserBudgetManager } from "./browser-budget";

export interface ScreenshotCaptureOptions {
  url: string;
  competitorId: string;
  pageId: string;
  width?: number;
  height?: number;
  fullPage?: boolean;
}

/**
 * Captures a real live full-page high-resolution website screenshot and stores it in Supabase Storage.
 */
export async function captureAndStoreScreenshot(
  options: ScreenshotCaptureOptions,
): Promise<StorageUploadResult> {
  const { url, competitorId, pageId, width = 1440, fullPage = true } = options;
  const cleanUrl = url.startsWith("http") ? url : `https://${url}`;

  // Add cache buster query parameter to ensure screenshot provider never returns a cached image
  const parsed = new URL(cleanUrl);
  parsed.searchParams.set("_radar_ts", Date.now().toString());
  const freshTargetUrl = parsed.toString();

  // Pure Cloudflare Browser Rendering Worker capture (No external third-party services)
  const internalWorkerUrl =
    process.env.INTERNAL_CRAWLER_URL ||
    process.env.INTERNAL_SCREENSHOT_WORKER_URL ||
    "https://competitor-radar-crawler.deepakmardi22.workers.dev";

  const browserBudget = BrowserBudgetManager.canUseBrowser();
  if (!browserBudget.allowed) {
    throw new Error(
      `Daily Cloudflare Browser Rendering quota reached (${browserBudget.remainingSeconds.toFixed(0)}s remaining). Screenshot skipped to protect quota.`,
    );
  }

  const internalApiSecret = process.env.INTERNAL_API_SECRET;
  if (!internalApiSecret && process.env.NODE_ENV === "production") {
    throw new Error(
      "INTERNAL_API_SECRET is not configured. Cannot authenticate with screenshot worker.",
    );
  }

  const sessionStart = Date.now();
  const response = await fetch(`${internalWorkerUrl}/api/screenshot`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${internalApiSecret || ""}`,
    },
    body: JSON.stringify({ url: freshTargetUrl, width, fullPage }),
    signal: AbortSignal.timeout(35000),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(
      `Cloudflare Worker screenshot error (${response.status}): ${errorText || response.statusText}`,
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (buffer.length < 500) {
    throw new Error(
      `Cloudflare Worker returned an invalid or empty screenshot image (${buffer.length} bytes).`,
    );
  }

  BrowserBudgetManager.recordUsage((Date.now() - sessionStart) / 1000);

  // Store in Supabase Storage
  return await storageService.uploadScreenshot(
    competitorId,
    pageId,
    buffer,
  );
}
