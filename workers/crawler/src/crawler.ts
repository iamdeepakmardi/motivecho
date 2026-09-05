import puppeteer from "@cloudflare/puppeteer";
import { Env, CrawlJobMessage } from "./types";

import { prepareAndCaptureScreenshot } from "./screenshot-capture";

export interface CrawlResult {
  rawHtml: string;
  cleanText: string;
  sha256Hash: string;
  screenshotBuffer?: ArrayBuffer;
  httpStatus: number;
  usedBrowser: boolean;
}

export async function executeCrawl(
  job: CrawlJobMessage,
  env: Env,
): Promise<CrawlResult> {
  let rawHtml = "";
  let httpStatus = 200;
  let usedBrowser = false;
  let screenshotBuffer: ArrayBuffer | undefined = undefined;

  if (job.requiresBrowser && env.BROWSER) {
    usedBrowser = true;
    const browser = await puppeteer.launch(env.BROWSER);
    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 1440, height: 900 });
      await page.setUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      );

      const response = await page.goto(job.url, {
        waitUntil: "networkidle2",
        timeout: 25000,
      });

      httpStatus = response?.status() || 200;

      // Execute robust full-page auto-scroll, lazy-load trigger, and screenshot capture
      const captureResult = await prepareAndCaptureScreenshot(page, {
        fullPage: true,
      });

      rawHtml = captureResult.rawHtml;
      screenshotBuffer = captureResult.screenshotBuffer;
    } finally {
      await browser.close();
    }
  } else {
    // Fast HTTP Fetch fallback with standard browser User-Agent and proxy support
    const targetUrl = (env as unknown as { PROXY_URL?: string }).PROXY_URL
      ? `${(env as unknown as { PROXY_URL?: string }).PROXY_URL}${encodeURIComponent(job.url)}`
      : job.url;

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

  return {
    rawHtml,
    cleanText,
    sha256Hash,
    screenshotBuffer,
    httpStatus,
    usedBrowser,
  };
}
