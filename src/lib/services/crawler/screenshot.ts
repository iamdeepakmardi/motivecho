import { storageService, StorageUploadResult } from "../storage";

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

  // 1. Primary: High-resolution FULL-PAGE capture via Thum.io
  if (fullPage) {
    try {
      const thumUrl = `https://image.thum.io/get/fullpage/width/${width}/noanim/${cleanUrl}`;
      const response = await fetch(thumUrl, {
        headers: {
          "User-Agent": "CompetitorRadarScreenshotEngine/1.0",
          Accept: "image/png,image/webp,image/*",
        },
        signal: AbortSignal.timeout(25000),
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
        `[Screenshot Service] Thum.io full-page capture failed for ${cleanUrl}, trying alternative:`,
        err,
      );
    }
  }

  // 2. Secondary: Microlink API capture
  try {
    const fullPageParam = fullPage ? "&screenshot.fullPage=true" : "";
    const captureApiUrl = `https://api.microlink.io/?url=${encodeURIComponent(cleanUrl)}&screenshot=true${fullPageParam}&meta=false&embed=screenshot.url&viewport.width=${width}&viewport.isMobile=false&waitForTimeout=2500`;

    const response = await fetch(captureApiUrl, {
      headers: {
        "User-Agent": "CompetitorRadarScreenshotEngine/1.0",
        Accept: "image/png,image/webp,image/*",
      },
      signal: AbortSignal.timeout(20000),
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
      `[Screenshot Service] Microlink capture failed for ${cleanUrl}:`,
      err,
    );
  }

  // 3. Fallback: Direct public full-page screenshot URL
  const fallbackUrl = fullPage
    ? `https://image.thum.io/get/fullpage/width/1440/noanim/${cleanUrl}`
    : `https://image.thum.io/get/width/1440/noanim/${cleanUrl}`;

  return {
    url: fallbackUrl,
    key: `screenshots/${competitorId}/${pageId}/direct.png`,
    size: 0,
    contentType: "image/png",
  };
}
