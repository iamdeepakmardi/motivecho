import puppeteer from "@cloudflare/puppeteer";
import { Env, CrawlJobMessage } from "./types";

import { prepareAndCaptureScreenshot } from "./screenshot-capture";
import { normalizeHtml } from "./normalizer";
import { injectStealthScripts } from "./stealth";

export interface CrawlResult {
  rawHtml: string;
  cleanText: string;
  sha256Hash: string;
  screenshotBuffer?: Uint8Array | ArrayBuffer;
  screenshotError?: string;
  httpStatus: number;
  usedBrowser: boolean;
  visualDiff?: {
    visualDiffPercentage: number;
    isVisuallyChanged: boolean;
  };
}

export async function captureScreenshot(
  url: string,
  env: Env,
  options?: { previousScreenshotUrl?: string | null; targetSelector?: string },
): Promise<{
  screenshotBuffer: Uint8Array | ArrayBuffer;
  rawHtml?: string;
  visibleText?: string;
  visualDiff?: { visualDiffPercentage: number; isVisuallyChanged: boolean };
}> {
  if (!env.BROWSER) throw new Error("BROWSER binding not configured");
  let browser;
  try {
    browser = await puppeteer.launch(env.BROWSER);
  } catch (launchErr: any) {
    if (
      launchErr?.message?.includes("429") ||
      launchErr?.message?.includes("Rate limit")
    ) {
      console.warn(
        "[Crawler] Browser 429 rate limit encountered. Backing off 3.5s...",
      );
      await new Promise((r) => setTimeout(r, 3500));
      browser = await puppeteer.launch(env.BROWSER);
    } else {
      throw launchErr;
    }
  }
  let page;
  try {
    page = await browser.newPage();
    await page.setExtraHTTPHeaders({
      "ngrok-skip-browser-warning": "true",
    });
    await injectStealthScripts(page);
    await page.setViewport({ width: 1440, height: 900 });
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    );

    try {
      await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 15000,
      });
    } catch (navErr) {
      console.warn(
        "[Crawler] Page goto warning, proceeding with loaded DOM:",
        navErr,
      );
    }

    const captureResult = await prepareAndCaptureScreenshot(page, {
      fullPage: true,
      previousScreenshotUrl: options?.previousScreenshotUrl,
      targetSelector: options?.targetSelector,
    });

    return {
      screenshotBuffer: captureResult.screenshotBuffer,
      rawHtml: captureResult.rawHtml,
      visibleText: captureResult.visibleText,
      visualDiff: captureResult.visualDiff,
    };
  } finally {
    if (page) {
      await page.close().catch(() => {});
    }
    await browser.close().catch(() => {});
  }
}

export async function executeCrawl(
  job: CrawlJobMessage,
  env: Env,
  captureScreenshotIfChanged: boolean = true,
): Promise<CrawlResult> {
  let rawHtml = "";
  let httpStatus = 200;

  const targetUrl = (env as unknown as { PROXY_URL?: string }).PROXY_URL
    ? `${(env as unknown as { PROXY_URL?: string }).PROXY_URL}${encodeURIComponent(job.url)}`
    : job.url;

  // ---------------------------------------------------------------------------
  // FAST PATH: sitemap / robots — plain text fetch, no browser rendering budget
  // ---------------------------------------------------------------------------
  if (job.pageType === "sitemap" || job.pageType === "robots") {
    try {
      const res = await fetch(targetUrl, {
        headers: {
          "User-Agent": "MotivechoBot/1.0 (+https://motivecho.com)",
          Accept: "text/xml,text/plain,application/xml,*/*;q=0.8",
        },
        signal: AbortSignal.timeout(8000),
      });
      httpStatus = res.status;
      rawHtml = res.ok ? await res.text() : "";
    } catch (fetchErr) {
      console.warn("[Crawler] sitemap/robots fetch notice:", fetchErr);
    }

    // Normalize raw text: strip XML tags for robots, keep as-is for hashing
    const cleanText = rawHtml.replace(/\s+/g, " ").trim().slice(0, 30000);
    const msgBuffer = new TextEncoder().encode(cleanText);
    const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
    const sha256Hash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    // Only capture a screenshot if the content actually changed AND browser is available
    // Note: raw XML/text in browser is not visually rich — we still do it for visual evidence
    let screenshotBuffer: Uint8Array | ArrayBuffer | undefined = undefined;
    const isChangedOrInitial =
      !job.previousHash || job.previousHash !== sha256Hash;
    if (isChangedOrInitial && captureScreenshotIfChanged && env.BROWSER) {
      try {
        const capture = await captureScreenshot(job.url, env);
        screenshotBuffer = capture.screenshotBuffer;
      } catch (sErr) {
        console.warn("[Crawler] sitemap/robots screenshot notice:", sErr);
      }
    }

    return {
      rawHtml,
      cleanText,
      sha256Hash,
      screenshotBuffer,
      httpStatus,
      usedBrowser: false,
    };
  }

  // ---------------------------------------------------------------------------
  // STANDARD PATH: Phase 1 — Fast HTTP Fetch (<200ms) with browser User-Agent
  // ---------------------------------------------------------------------------
  try {
    const res = await fetch(targetUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9", // 2C: suppress geo-personalised content
        "ngrok-skip-browser-warning": "true",
      },
      signal: AbortSignal.timeout(10000),
    });
    httpStatus = res.status;
    // 2A: Treat rate-limiting and server errors as "no data" — do NOT hash error pages
    if (res.status === 429 || res.status >= 500) {
      console.warn(
        `[Crawler] HTTP ${res.status} for ${job.url} — treating as no-data, keeping previous hash.`,
      );
      rawHtml = "";
    } else if (res.ok || res.status === 304) {
      rawHtml = await res.text();
    }
  } catch (fetchErr) {
    console.warn(
      "[Crawler] Fast HTTP fetch notice, fallback to browser:",
      fetchErr,
    );
  }

  // 2B: Preserve previous hash when no meaningful content was fetched
  if (!rawHtml && job.previousHash) {
    console.log(
      `[Crawler] Empty body for ${job.url} — preserving previous hash, no diff triggered.`,
    );
    return {
      rawHtml: "",
      cleanText: "",
      sha256Hash: job.previousHash,
      screenshotBuffer: undefined,
      httpStatus,
      usedBrowser: false,
    };
  }

  // Normalize content using unified edge-safe normalizer — identical logic to
  // src/lib/services/crawler/normalizer.ts so both produce the same SHA-256.
  const normalized = await normalizeHtml(rawHtml);
  let cleanText = normalized.cleanText;
  let sha256Hash = normalized.sha256Hash;

  // SPA / Client-Side Rendered Detection:
  // If raw fetch returned an empty SPA container or very sparse text (<150 characters),
  // a client-rendered framework (React, Vue, etc.) needs headless JS execution to reveal
  // semantic pricing and feature content.
  const isClientRenderedSpa =
    cleanText.length < 150 &&
    (rawHtml.includes('id="root"') ||
      rawHtml.includes('id="app"') ||
      rawHtml.includes('id="__next"') ||
      rawHtml.includes('id="__nuxt"') ||
      rawHtml.includes("<noscript") ||
      rawHtml.includes("enable JavaScript"));

  // Phase 2: Diff-First - ONLY capture screenshot if hash changed (or initial crawl) AND browser is available,
  // or if page is detected as a client-rendered SPA needing JavaScript execution.
  let screenshotBuffer: Uint8Array | ArrayBuffer | undefined = undefined;
  let screenshotError: string | undefined = undefined;
  let visualDiff:
    { visualDiffPercentage: number; isVisuallyChanged: boolean } | undefined =
    undefined;
  let usedBrowser = false;

  const isChangedOrInitial =
    !job.previousHash || job.previousHash !== sha256Hash;
  const shouldRunBrowser =
    (isChangedOrInitial || isClientRenderedSpa) &&
    captureScreenshotIfChanged &&
    Boolean(env.BROWSER);

  if (shouldRunBrowser) {
    try {
      usedBrowser = true;
      const capture = await captureScreenshot(job.url, env, {
        previousScreenshotUrl: job.previousScreenshotUrl,
        targetSelector: job.targetSelector,
      });
      screenshotBuffer = capture.screenshotBuffer;
      visualDiff = capture.visualDiff;
      if (capture.rawHtml && capture.rawHtml.length > rawHtml.length) {
        rawHtml = capture.rawHtml;
      }
      if (capture.visibleText && capture.visibleText.length > 50) {
        cleanText = capture.visibleText;
        // If content was extracted via browser, compute hash from rendered text
        try {
          const msgBuffer = new TextEncoder().encode(cleanText);
          const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
          sha256Hash = Array.from(new Uint8Array(hashBuffer))
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");
        } catch {
          // Keep existing sha256Hash if crypto subtle digest fails
        }
      }
    } catch (bErr: any) {
      screenshotError = bErr instanceof Error ? bErr.message : String(bErr);
      console.error(
        `[Crawler Browser Capture Error] URL: ${job.url}, Reason: ${screenshotError}`,
      );
    }
  }

  return {
    rawHtml,
    cleanText,
    sha256Hash,
    screenshotBuffer,
    screenshotError,
    httpStatus,
    usedBrowser,
    visualDiff,
  };
}
