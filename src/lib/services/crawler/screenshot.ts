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

  // 0. Primary: Internal Cloudflare Browser Rendering Worker (if configured & within 10 min daily budget)
  const internalWorkerUrl =
    process.env.INTERNAL_CRAWLER_URL ||
    process.env.INTERNAL_SCREENSHOT_WORKER_URL;

  const browserBudget = BrowserBudgetManager.canUseBrowser();

  if (internalWorkerUrl && browserBudget.allowed) {
    const sessionStart = Date.now();
    try {
      const response = await fetch(`${internalWorkerUrl}/api/screenshot`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.INTERNAL_API_SECRET || ""}`,
        },
        body: JSON.stringify({ url: freshTargetUrl, width, fullPage }),
        signal: AbortSignal.timeout(28000),
      });

      if (response.ok) {
        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        if (buffer.length > 5000) {
          BrowserBudgetManager.recordUsage((Date.now() - sessionStart) / 1000);
          const result = await storageService.uploadScreenshot(
            competitorId,
            pageId,
            buffer,
          );
          return result;
        }
      }
    } catch (err) {
      console.warn(
        `[Screenshot Service] Internal worker capture failed, falling back:`,
        err,
      );
    }
  }

  // 1. High-resolution FULL-PAGE capture via Thum.io
  if (fullPage) {
    try {
      const thumUrl = `https://image.thum.io/get/fullpage/width/${width}/noanim/${freshTargetUrl}`;
      const response = await fetch(thumUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Accept: "image/png,image/webp,image/*",
        },
        signal: AbortSignal.timeout(6000),
      });

      if (response.ok) {
        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        if (buffer.length > 5000) {
          const result = await storageService.uploadScreenshot(
            competitorId,
            pageId,
            buffer,
          );
          return result;
        }
      }
    } catch (err) {
      console.warn(
        `[Screenshot Service] Thum.io full-page capture failed for ${freshTargetUrl}, trying alternative:`,
        err,
      );
    }
  }

  // 2. Secondary: Microlink API capture
  try {
    const fullPageParam = fullPage ? "&screenshot.fullPage=true" : "";
    const captureApiUrl = `https://api.microlink.io/?url=${encodeURIComponent(freshTargetUrl)}&screenshot=true${fullPageParam}&meta=false&embed=screenshot.url&viewport.width=${width}&viewport.isMobile=false&waitForTimeout=2500`;

    const response = await fetch(captureApiUrl, {
      headers: {
        "User-Agent": "CompetitorRadarScreenshotEngine/1.0",
        Accept: "image/png,image/webp,image/*",
      },
      signal: AbortSignal.timeout(6000),
    });

    if (response.ok) {
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (buffer.length > 2000) {
        const result = await storageService.uploadScreenshot(
          competitorId,
          pageId,
          buffer,
        );
        return result;
      }
    }
  } catch (err) {
    console.warn(
      `[Screenshot Service] Microlink capture failed for ${freshTargetUrl}:`,
      err,
    );
  }

  // 3. Fallback: Direct public full-page screenshot URL
  const fallbackUrl = fullPage
    ? `https://image.thum.io/get/fullpage/width/1440/noanim/${freshTargetUrl}`
    : `https://image.thum.io/get/width/1440/noanim/${freshTargetUrl}`;

  return {
    url: fallbackUrl,
    key: `screenshots/${competitorId}/${pageId}/direct.png`,
    size: 0,
    contentType: "image/png",
  };
}
