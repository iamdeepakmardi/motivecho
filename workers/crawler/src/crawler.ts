import puppeteer from "@cloudflare/puppeteer";
import * as cheerio from "cheerio";
import { Env, CrawlJobMessage } from "./types";

export interface CrawlResult {
  rawHtml: string;
  cleanText: string;
  sha256Hash: string;
  screenshotBuffer?: ArrayBuffer;
  httpStatus: number;
  usedBrowser: boolean;
}

export async function executeCrawl(job: CrawlJobMessage, env: Env): Promise<CrawlResult> {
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
      await page.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 CompetitorRadar/1.0");

      const response = await page.goto(job.url, {
        waitUntil: "networkidle2",
        timeout: 25000,
      });

      httpStatus = response?.status() || 200;
      rawHtml = await page.content();

      // Capture screenshot
      const screenshot = await page.screenshot({ fullPage: false, type: "webp", quality: 80 });
      screenshotBuffer = screenshot.buffer as ArrayBuffer;
    } finally {
      await browser.close();
    }
  } else {
    // Fast HTTP Fetch fallback
    const res = await fetch(job.url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; CompetitorRadarBot/1.0; +https://competitorradar.io)",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });

    httpStatus = res.status;
    rawHtml = await res.text();
  }

  // Clean and normalize content
  const $ = cheerio.load(rawHtml);
  $("script, style, noscript, iframe, svg, canvas, link, meta, [id*='cookie'], [class*='cookie']").remove();

  const cleanText = $("body")
    .text()
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean)
    .join("\n");

  // Calculate SHA-256 hash using Web Crypto API
  const msgUint8 = new TextEncoder().encode(cleanText);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const sha256Hash = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");

  return {
    rawHtml,
    cleanText,
    sha256Hash,
    screenshotBuffer,
    httpStatus,
    usedBrowser,
  };
}
