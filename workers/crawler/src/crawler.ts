import puppeteer from "@cloudflare/puppeteer";
import { Env, CrawlJobMessage } from "./types";

import { prepareAndCaptureScreenshot } from "./screenshot-capture";

export interface CrawlResult {
  rawHtml: string;
  cleanText: string;
  sha256Hash: string;
  screenshotBuffer?: Uint8Array | ArrayBuffer;
  httpStatus: number;
  usedBrowser: boolean;
}

export async function captureScreenshot(
  url: string,
  env: Env,
): Promise<{ screenshotBuffer: Uint8Array | ArrayBuffer; rawHtml?: string }> {
  if (!env.BROWSER) throw new Error("BROWSER binding not configured");
  const browser = await puppeteer.launch(env.BROWSER);
  let page;
  try {
    page = await browser.newPage();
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
      console.warn("[Crawler] Page goto warning, proceeding with loaded DOM:", navErr);
    }

    const captureResult = await prepareAndCaptureScreenshot(page, {
      fullPage: true,
    });

    return {
      screenshotBuffer: captureResult.screenshotBuffer,
      rawHtml: captureResult.rawHtml,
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
    const isChangedOrInitial = !job.previousHash || job.previousHash !== sha256Hash;
    if (isChangedOrInitial && captureScreenshotIfChanged && env.BROWSER) {
      try {
        const capture = await captureScreenshot(job.url, env);
        screenshotBuffer = capture.screenshotBuffer;
      } catch (sErr) {
        console.warn("[Crawler] sitemap/robots screenshot notice:", sErr);
      }
    }

    return { rawHtml, cleanText, sha256Hash, screenshotBuffer, httpStatus, usedBrowser: false };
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
      },
    });
    httpStatus = res.status;
    rawHtml = await res.text();
  } catch (fetchErr) {
    console.warn("[Crawler] Fast HTTP fetch notice, fallback to browser:", fetchErr);
  }

  // Clean and normalize content using fast edge-safe regex (<2ms CPU)
  const cleanText = rawHtml
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
    .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, "")
    .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 30000);

  // Compute SHA-256
  const msgBuffer = new TextEncoder().encode(cleanText);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const sha256Hash = hashArray
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  // Phase 2: Diff-First - ONLY capture screenshot if hash changed (or initial crawl) AND browser is available
  let screenshotBuffer: Uint8Array | ArrayBuffer | undefined = undefined;
  let usedBrowser = false;

  const isChangedOrInitial = !job.previousHash || job.previousHash !== sha256Hash;
  if (isChangedOrInitial && captureScreenshotIfChanged && env.BROWSER) {
    try {
      usedBrowser = true;
      const capture = await captureScreenshot(job.url, env);
      screenshotBuffer = capture.screenshotBuffer;
      if (capture.rawHtml && capture.rawHtml.length > rawHtml.length) {
        rawHtml = capture.rawHtml;
      }
    } catch (bErr) {
      console.warn("[Crawler] Browser screenshot capture notice:", bErr);
    }
  }

  return {
    rawHtml,
    cleanText,
    sha256Hash,
    screenshotBuffer,
    httpStatus,
    usedBrowser,
  };
}
