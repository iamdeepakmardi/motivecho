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

export function isPrivateOrInternalHost(rawHost: string): boolean {
  if (!rawHost) return true;

  const host = rawHost
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "");

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".lan") ||
    host.endsWith(".home.arpa") ||
    host === "metadata.google.internal"
  ) {
    return true;
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const octets = [
      parseInt(ipv4Match[1], 10),
      parseInt(ipv4Match[2], 10),
      parseInt(ipv4Match[3], 10),
      parseInt(ipv4Match[4], 10),
    ];
    if (octets.some((o) => o < 0 || o > 255)) return true;

    const [a, b] = octets;
    if (a === 0) return true;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true;

    return false;
  }

  if (
    host === "::1" ||
    host === "::" ||
    host === "0000:0000:0000:0000:0000:0000:0001"
  ) {
    return true;
  }
  if (host.startsWith("fc") || host.startsWith("fd")) {
    return true;
  }
  if (
    host.startsWith("fe80:") ||
    host.startsWith("fe90:") ||
    host.startsWith("fea0:") ||
    host.startsWith("feb0:")
  ) {
    return true;
  }
  if (host.startsWith("::ffff:")) {
    const mappedIpv4 = host.replace(/^::ffff:/, "");
    return isPrivateOrInternalHost(mappedIpv4);
  }

  return false;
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

  // SSRF guard on target destination (Item 20)
  try {
    const parsedTarget = new URL(url);
    if (isPrivateOrInternalHost(parsedTarget.hostname)) {
      throw new Error(
        `SSRF guard: Target hostname "${parsedTarget.hostname}" is a private or internal network address`,
      );
    }
  } catch (urlErr: any) {
    throw new Error(`Invalid or blocked target URL: ${urlErr.message}`);
  }

  let browser;
  try {
    browser = await puppeteer.launch(env.BROWSER);
  } catch (launchErr: any) {
    let launched = false;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const delay = Math.min(
        1000 * Math.pow(2, attempt) + Math.random() * 2000,
        10000,
      );
      console.warn(
        `[Crawler] Browser launch failed (${launchErr?.message}) — retry ${attempt}/3 after ${Math.round(delay)}ms`,
      );
      await new Promise((r) => setTimeout(r, delay));
      try {
        browser = await puppeteer.launch(env.BROWSER);
        launched = true;
        break;
      } catch (retryErr: any) {
        if (attempt === 3) throw retryErr;
      }
    }
    if (!launched) throw launchErr;
  }
  if (!browser) throw new Error("Failed to launch browser");
  let page;
  try {
    page = await browser.newPage();
    await page.setExtraHTTPHeaders({
      "ngrok-skip-browser-warning": "true",
    });

    // SSRF & DNS rebinding protection (Item 20): Intercept requests and abort private destinations
    await page.setRequestInterception(true);
    page.on("request", (req: any) => {
      try {
        const reqUrl = new URL(req.url());
        if (isPrivateOrInternalHost(reqUrl.hostname)) {
          req.abort();
          return;
        }
        req.continue();
      } catch {
        req.continue();
      }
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
  let httpStatus = 0;

  const targetUrl = (env as unknown as { PROXY_URL?: string }).PROXY_URL
    ? `${(env as unknown as { PROXY_URL?: string }).PROXY_URL}${encodeURIComponent(job.url)}`
    : job.url;

  // SSRF guard on target destination (Item 20)
  try {
    const parsedTarget = new URL(job.url);
    if (isPrivateOrInternalHost(parsedTarget.hostname)) {
      console.warn(
        `[Crawler SSRF Guard] Blocked private destination for ${job.url}`,
      );
      return {
        rawHtml: "",
        cleanText: "",
        sha256Hash: job.previousHash || "",
        screenshotBuffer: undefined,
        screenshotError:
          "Target URL rejected: resolves to private/internal network",
        httpStatus: 400,
        usedBrowser: false,
      };
    }
  } catch {
    return {
      rawHtml: "",
      cleanText: "",
      sha256Hash: job.previousHash || "",
      screenshotBuffer: undefined,
      screenshotError: "Invalid URL",
      httpStatus: 400,
      usedBrowser: false,
    };
  }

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
      httpStatus = 502;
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
    httpStatus = 502; // network-level failure
  }

  // Detect Bot Challenge Pages (Item 28: Cloudflare, DataDome, PerimeterX/HUMAN, Akamai, AWS WAF)
  const isCfChallenge =
    rawHtml.includes("cf-browser-verification") ||
    rawHtml.includes("cf-turnstile") ||
    rawHtml.includes("Just a moment...") ||
    rawHtml.includes("Attention Required! | Cloudflare") ||
    (rawHtml.includes("_cf_chl") && rawHtml.length < 15000);

  const isDataDomeChallenge =
    rawHtml.includes("datadome.js") ||
    rawHtml.includes("captcha-delivery.com") ||
    rawHtml.includes("geo.captcha-delivery.com");

  const isPerimeterXChallenge =
    rawHtml.includes("_pxCheck") ||
    rawHtml.includes("px-captcha") ||
    rawHtml.includes("px-client") ||
    rawHtml.includes("client.perimeterx.net");

  const isWafOrGenericChallenge =
    rawHtml.length < 25000 &&
    (rawHtml.includes("awswaf") ||
      rawHtml.includes("challenge.js") ||
      /(?:verify you are human|please verify your browser|security check to access|robot or human|enable javascript and cookies to continue|access denied.*automated access)/i.test(
        rawHtml,
      ));

  const isBotChallenge =
    isCfChallenge ||
    isDataDomeChallenge ||
    isPerimeterXChallenge ||
    isWafOrGenericChallenge;

  if (isBotChallenge) {
    console.warn(
      `[Crawler] Anti-bot challenge detected for ${job.url}. Suppressing diff.`,
    );
    return {
      rawHtml: "",
      cleanText: "",
      sha256Hash: job.previousHash || "",
      screenshotBuffer: undefined,
      screenshotError:
        "Blocked by anti-bot challenge (Cloudflare/DataDome/PerimeterX/WAF)",
      httpStatus: 429,
      usedBrowser: false,
    };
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

  // Treat confirmed soft-404 pages as HTTP 404 to trigger error backoff
  if (normalized.isSoft404 && httpStatus === 200) {
    console.warn(
      `[Crawler] Soft-404 detected for ${job.url}. Treating as HTTP 404.`,
    );
    httpStatus = 404;
  }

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

  const hasNoBaselineScreenshot = !job.previousScreenshotUrl;
  const isChangedOrInitial =
    !job.previousHash ||
    job.previousHash !== sha256Hash ||
    hasNoBaselineScreenshot;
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

  // Item 15: If browser was required and hit rate limit, capacity, or missing baseline capture,
  // re-throw to allow Cloudflare Queues to retry with exponential backoff rather than saving a screenshot-less snapshot!
  if (shouldRunBrowser && !screenshotBuffer && screenshotError) {
    const isRateLimitedOrCapacity =
      screenshotError.includes("429") ||
      /rate\s*limit/i.test(screenshotError) ||
      /capacity|concurrency|resource|timeout|closed|disconnected|launch/i.test(
        screenshotError,
      );

    if (
      isClientRenderedSpa ||
      isRateLimitedOrCapacity ||
      hasNoBaselineScreenshot
    ) {
      console.error(
        `[Crawler Browser Retry] Browser capture failed for ${job.url}: ${screenshotError}. Re-throwing to trigger queue retry.`,
      );
      throw new Error(
        `Browser capture required for ${job.url} but failed: ${screenshotError}`,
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
