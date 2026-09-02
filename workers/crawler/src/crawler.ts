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
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 CompetitorRadar/1.0",
      );

      const response = await page.goto(job.url, {
        waitUntil: "networkidle2",
        timeout: 25000,
      });

      httpStatus = response?.status() || 200;
      rawHtml = await page.content();

      // Scroll through the page to trigger lazy-loaded content before screenshotting.
      // @cloudflare/puppeteer's remote browser does not reliably capture content
      // beyond the initial viewport with fullPage:true unless the content has
      // been scrolled into view first.
      await page.evaluate(async () => {
        await new Promise<void>((resolve) => {
          const scrollStep = 250; // px per tick
          const tickDelay = 120; // ms between ticks
          const doc = (
            globalThis as unknown as {
              document: {
                scrollingElement?: {
                  scrollTop: number;
                  scrollHeight: number;
                  clientHeight: number;
                  scrollBy: (x: number, y: number) => void;
                };
                documentElement: {
                  scrollTop: number;
                  scrollHeight: number;
                  clientHeight: number;
                  scrollBy: (x: number, y: number) => void;
                };
              };
            }
          ).document;
          const timer = setInterval(() => {
            const el = doc.scrollingElement ?? doc.documentElement;
            const { scrollTop, scrollHeight, clientHeight } = el;
            el.scrollBy(0, scrollStep);
            if (scrollTop + clientHeight >= scrollHeight) {
              clearInterval(timer);
              resolve();
            }
          }, tickDelay);
        });
      });

      // Scroll back to top and wait briefly for any re-render
      await page.evaluate(() => {
        const win = globalThis as unknown as {
          scrollTo: (x: number, y: number) => void;
        };
        if (typeof win.scrollTo === "function") {
          win.scrollTo(0, 0);
        }
      });
      await new Promise((r) => setTimeout(r, 500));

      // Capture full-page screenshot (entire site from top to footer)
      const screenshot = await page.screenshot({
        fullPage: true,
        type: "webp",
        quality: 80,
      });
      screenshotBuffer = screenshot.buffer as ArrayBuffer;
    } finally {
      await browser.close();
    }
  } else {
    // Fast HTTP Fetch fallback
    const res = await fetch(job.url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; CompetitorRadarBot/1.0; +https://competitorradar.io)",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });

    httpStatus = res.status;
    rawHtml = await res.text();
  }

  // Clean and normalize content
  const $ = cheerio.load(rawHtml);
  $(
    "script, style, noscript, iframe, svg, canvas, link, meta, [id*='cookie'], [class*='cookie']",
  ).remove();

  const cleanText = $("body").text().replace(/\s+/g, " ").trim();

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
