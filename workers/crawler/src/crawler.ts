import puppeteer from "@cloudflare/puppeteer";
import { Env, CrawlJobMessage, CrawlResult } from "./types";

export type { CrawlResult };

import { prepareAndCaptureScreenshot } from "./screenshot-capture";
import {
  normalizeHtml,
  normalizeExtractedText,
  isSoft404Content,
  isBotChallengeContent,
  isClientCrashContent,
} from "./normalizer";
import { computeFilteredDiff } from "./diff-filter";
import { injectStealthScripts } from "./stealth";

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
    host.endsWith(".svc") ||
    host.endsWith(".cluster.local") ||
    host.endsWith(".corp") ||
    host === "metadata.google.internal"
  ) {
    return true;
  }

  // Integer DWORD notation (e.g. 2130706433 for 127.0.0.1)
  if (/^\d+$/.test(host)) {
    const num = Number(host);
    if (!isNaN(num) && num >= 0 && num <= 4294967295) {
      const a = (num >>> 24) & 255;
      const b = (num >>> 16) & 255;
      const c = (num >>> 8) & 255;
      const d = num & 255;
      return isPrivateOrInternalHost(`${a}.${b}.${c}.${d}`);
    }
    return true;
  }

  // Hex DWORD notation (e.g. 0x7f000001)
  if (/^0x[0-9a-f]+$/i.test(host)) {
    const num = parseInt(host, 16);
    if (!isNaN(num) && num >= 0 && num <= 4294967295) {
      const a = (num >>> 24) & 255;
      const b = (num >>> 16) & 255;
      const c = (num >>> 8) & 255;
      const d = num & 255;
      return isPrivateOrInternalHost(`${a}.${b}.${c}.${d}`);
    }
    return true;
  }

  // IPv4 format check (including octal/hex octets like 0177.0.0.1 or 0x7f.0.0.1)
  const ipv4Parts = host.split(".");
  if (ipv4Parts.length === 4) {
    const octets = ipv4Parts.map((part) => {
      if (/^0x[0-9a-f]+$/i.test(part)) return parseInt(part, 16);
      if (/^0[0-7]+$/.test(part)) return parseInt(part, 8);
      if (/^\d+$/.test(part)) return parseInt(part, 10);
      return NaN;
    });

    if (octets.some((o) => isNaN(o) || o < 0 || o > 255)) return true;

    const [a, b] = octets;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8
    if (a === 169 && b === 254) return true; // 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
    if (a >= 224) return true; // multicast / reserved

    return false;
  }

  // IPv6 format check (must contain at least one colon)
  if (host.includes(":")) {
    if (
      host === "::1" ||
      host === "::" ||
      /^0*(?::0*)*:1$/.test(host)
    ) {
      return true;
    }
    // IPv6 Unique Local (fc00::/7 -> fc or fd)
    if (/^f[cd][0-9a-f]{0,2}:/i.test(host)) {
      return true;
    }
    // IPv6 Link-Local (fe80::/10)
    if (/^fe[89ab][0-9a-f]{0,2}:/i.test(host)) {
      return true;
    }
    // IPv4-mapped IPv6 (::ffff:w.x.y.z or 0:0:0:0:0:ffff:w.x.y.z or ::ffff:hex:hex)
    if (/(?:^|:)ffff:(?:[0-9a-f]+(?::|\.))/i.test(host) || host.startsWith("::ffff:")) {
      const idx = host.toLowerCase().lastIndexOf("ffff:");
      const mapped = host.slice(idx + 5);
      if (mapped.includes(".")) {
        return isPrivateOrInternalHost(mapped);
      }
      const hexParts = mapped.split(":");
      if (hexParts.length === 2) {
        const p1 = parseInt(hexParts[0], 16);
        const p2 = parseInt(hexParts[1], 16);
        if (!isNaN(p1) && !isNaN(p2)) {
          const ipStr = `${(p1 >> 8) & 255}.${p1 & 255}.${(p2 >> 8) & 255}.${p2 & 255}`;
          return isPrivateOrInternalHost(ipStr);
        }
      }
      return true;
    }
    return false;
  }

  return false;
}

/**
 * Third-party noise domains: tracking, session recording, live chat widgets, cookie popups.
 * Blocking these via request interception saves bandwidth, speeds up page loads,
 * and prevents chat bubbles and consent dialogs from mutating the DOM or causing visual diffs.
 */
export const BLOCKED_THIRD_PARTY_NOISE_PATTERNS = [
  // Live chat & customer support widgets
  /(?:^|\.)(?:intercom\.io|intercomcdn\.com|crisp\.chat|drift\.com|zendesk\.com|zopim\.com|freshchat\.com|tidio\.co|livechatinc\.com|helpscout\.net|tawk\.to)$/i,
  // Product analytics, session replays, and heatmaps
  /(?:^|\.)(?:hotjar\.com|clarity\.ms|fullstory\.com|segment\.io|segment\.com|googletagmanager\.com|google-analytics\.com|analytics\.google\.com|datadoghq-browser-agent\.com|logrocket\.io|posthog\.com|mixpanel\.com|amplitude\.com|heap\.io)$/i,
  // Cookie consent & GDPR banner SDKs
  /(?:^|\.)(?:onetrust\.com|cookiebot\.com|usercentrics\.eu|trustarc\.com|didomi\.io|quantcast\.com|termly\.io|axeptio\.eu|klaro\.org)$/i,
  // Digital adoption, product tours & notification widgets
  /(?:^|\.)(?:pendo\.io|beamer\.com|chameleon\.io|appcues\.com|walkme\.com|userguiding\.com)$/i,
];

export const MEDIA_FILE_EXTENSIONS =
  /\.(?:mp4|webm|ogg|avi|mov|m3u8|mp3|wav|flv)(?:[?#]|$)/i;

export class BrowserRateLimitError extends Error {
  constructor(
    message: string = "Cloudflare Browser Rate Limit Exceeded (429)",
  ) {
    super(message);
    this.name = "BrowserRateLimitError";
  }
}

/**
 * Acquire a browser session from Cloudflare Browser Run.
 *
 * Strategies:
 * 1. Warm Session Reconnection: Reconnect to an existing idle session if available
 *    via `puppeteer.sessions(env.BROWSER)`. This provides instant execution (<50ms)
 *    and completely bypasses new browser creation rate limits (HTTP 429).
 * 2. Fail-Fast on 429 Rate Limit: On Cloudflare Workers Free Tier, new browser instances
 *    are limited to 1 every 20 seconds. Instead of holding the Worker thread asleep for 25s
 *    (which triggers queue message timeouts and WebSocket disconnects), immediately throw
 *    BrowserRateLimitError so Cloudflare Queues delays redelivery cleanly with `msg.retry({ delaySeconds: 25 })`.
 */
async function acquireBrowserSession(env: Env): Promise<{
  browser: any;
  isReused: boolean;
}> {
  // 1. Try to reconnect to an existing idle session if available
  try {
    const activeSessions = await puppeteer.sessions(env.BROWSER);
    if (Array.isArray(activeSessions) && activeSessions.length > 0) {
      const freeSessions = activeSessions.filter((s) => !s.connectionId);
      if (freeSessions.length > 0) {
        const picked = freeSessions[0];
        try {
          const connected = await puppeteer.connect(
            env.BROWSER,
            picked.sessionId,
          );
          if (connected) {
            console.log(
              `[Crawler] Reused warm browser session: ${picked.sessionId}`,
            );
            return { browser: connected, isReused: true };
          }
        } catch (sessConnErr: any) {
          console.warn(
            `[Crawler] Reconnecting to idle session failed: ${sessConnErr?.message}`,
          );
        }
      }
    }
  } catch (sessErr: any) {
    console.warn(
      `[Crawler] Session discovery notice (launching fresh): ${sessErr?.message || sessErr}`,
    );
  }

  // 2. Launch a new browser session.
  // Fail-fast on 429 rate limit: On Cloudflare Workers Free Tier, new browser instances
  // are limited to 1 every 20 seconds. Instead of holding the Worker thread asleep for 20s
  // (which risks queue message timeouts), immediately throw BrowserRateLimitError so
  // Cloudflare Queues delays redelivery cleanly via message retry.
  try {
    const browser = await puppeteer.launch(env.BROWSER);
    return { browser, isReused: false };
  } catch (launchErr: any) {
    const isRateLimited =
      launchErr?.message?.includes("429") ||
      /rate\s*limit/i.test(launchErr?.message || "");

    if (isRateLimited) {
      console.warn(
        `[Crawler] Browser launch rate-limited (429): ${launchErr?.message}. Delegating backoff to Cloudflare Queue.`,
      );
      throw new BrowserRateLimitError(
        launchErr?.message || "Cloudflare Browser Rate Limit Exceeded (429)",
      );
    }

    // For transient non-rate-limit errors, attempt one brief retry after 500ms
    try {
      await new Promise((r) => setTimeout(r, 500));
      const browser = await puppeteer.launch(env.BROWSER);
      return { browser, isReused: false };
    } catch (retryErr: any) {
      throw retryErr || launchErr;
    }
  }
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

  const { browser, isReused } = await acquireBrowserSession(env);
  let page: any;
  let browserCrashed = false;

  try {
    page = await browser.newPage();
    await page.setBypassCSP(true).catch(() => {});
    await page.setExtraHTTPHeaders({
      "ngrok-skip-browser-warning": "true",
      "Accept-Language": "en-US,en;q=0.9",
    });

    let targetHostname = "";
    try {
      targetHostname = new URL(url).hostname
        .replace(/^www\./, "")
        .toLowerCase();
    } catch {}

    // Set US geo cookies directly in the browser jar to prevent European/Asian PoP language switching
    try {
      if (targetHostname) {
        await (page as any).setCookie?.(
          { name: "stripe_country", value: "US", domain: `.${targetHostname}`, path: "/" },
          { name: "country", value: "US", domain: `.${targetHostname}`, path: "/" },
          { name: "preferred_locale", value: "en-US", domain: `.${targetHostname}`, path: "/" },
          { name: "locale", value: "en-US", domain: `.${targetHostname}`, path: "/" },
          { name: "lang", value: "en", domain: `.${targetHostname}`, path: "/" },
          { name: "OptanonAlertBoxClosed", value: "true", domain: `.${targetHostname}`, path: "/" },
        );
      }
    } catch {}

    // SSRF & DNS rebinding protection (Item 20) + Layer 1 Noise & Media Interception
    await page.setRequestInterception(true);
    page.on("request", (req: any) => {
      try {
        const reqUrl = new URL(req.url());
        const reqHostname = reqUrl.hostname.toLowerCase();

        // 1. SSRF & private network address guard
        if (isPrivateOrInternalHost(reqHostname)) {
          req.abort();
          return;
        }

        // 2. Abort heavy media streaming (videos, audio loops, m3u8) to eliminate video frame diff jitter and save Free Tier memory
        const resourceType = req.resourceType ? req.resourceType() : "";
        if (
          resourceType === "media" ||
          MEDIA_FILE_EXTENSIONS.test(reqUrl.pathname)
        ) {
          req.abort();
          return;
        }

        // 3. Abort third-party noise, trackers, chat widgets & consent SDKs (unless the site being crawled is that provider itself)
        const isTargetDomain =
          targetHostname &&
          (reqHostname === targetHostname ||
            reqHostname.endsWith(`.${targetHostname}`));
        if (
          !isTargetDomain &&
          BLOCKED_THIRD_PARTY_NOISE_PATTERNS.some((pattern) =>
            pattern.test(reqHostname),
          )
        ) {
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
      await (page as any).emulateTimezone?.("UTC");
    } catch {}

    try {
      await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 15000,
      });
    } catch (navErr) {
      console.warn(
        "[Crawler] Page goto warning, checking if DOM was partially loaded:",
        navErr,
      );
    }

    const currentUrl = page.url();
    if (
      !currentUrl ||
      currentUrl === "about:blank" ||
      currentUrl.startsWith("chrome-error://")
    ) {
      throw new Error(
        `Navigation failed: Destination could not be loaded (${currentUrl || "empty"})`,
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
  } catch (err: any) {
    if (
      /disconnected|closed|crash|target destroyed|session/i.test(
        err?.message || "",
      )
    ) {
      browserCrashed = true;
    }
    throw err;
  } finally {
    if (page) {
      try {
        await page.close();
      } catch {}
    }
    if (browser) {
      try {
        if (browserCrashed) {
          await browser.close().catch(() => {});
        } else {
          // Both reused and freshly launched sessions are disconnected to keep the remote
          // Chromium instance warm in Cloudflare's pool for the next queued crawl job.
          await browser.disconnect().catch(() => browser.close().catch(() => {}));
        }
      } catch {}
    }
  }
}

/**
 * Computes a lightweight, deterministic fingerprint of an SPA's static HTML shell
 * by hashing script bundle URLs, stylesheets, title, and build IDs.
 *
 * Used on Cloudflare Free Tier to detect whether a deployed client-rendered SPA has
 * actually changed before launching Puppeteer, saving up to 90% of the 10 min/day browser quota.
 */
export function extractSpaBundleFingerprint(rawHtml: string): string {
  if (!rawHtml) return "empty";
  const scriptSrcs: string[] = [];
  const linkHrefs: string[] = [];

  const scriptRegex = /<script\b[^>]*\bsrc=["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = scriptRegex.exec(rawHtml)) !== null) {
    const src = m[1];
    if (
      !/(?:google-analytics|googletagmanager|clarity|hotjar|intercom|segment|crisp)/i.test(
        src,
      )
    ) {
      scriptSrcs.push(src);
    }
  }

  const linkRegex =
    /<link\b[^>]*\bhref=["']([^"']+)["'][^>]*\brel=["']stylesheet["']/gi;
  while ((m = linkRegex.exec(rawHtml)) !== null) {
    linkHrefs.push(m[1]);
  }

  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(rawHtml);
  const title = titleMatch ? titleMatch[1].trim() : "";

  const buildIdMatch = /"buildId":"([^"]+)"/i.exec(rawHtml);
  const buildId = buildIdMatch ? buildIdMatch[1] : "";

  const payload = `${title}|${buildId}|${scriptSrcs.sort().join(",")}|${linkHrefs.sort().join(",")}`;

  let hash = 5381;
  for (let i = 0; i < payload.length; i++) {
    hash = (hash * 33) ^ payload.charCodeAt(i);
  }
  return Math.abs(hash).toString(16);
}

function base64ToUint8Array(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Serverless high-concurrency crawl & visual diff engine via Modal.com Playwright.
 * Bypasses Cloudflare 1-browser-per-20s (429) rate limit and handles anti-bot challenges.
 */
export async function crawlViaModal(
  job: CrawlJobMessage,
  env: Env,
): Promise<CrawlResult | null> {
  if (!env.MODAL_CRAWLER_URL) return null;

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (env.MODAL_API_KEY) {
      headers["Authorization"] = `Bearer ${env.MODAL_API_KEY}`;
    }

    const payload = {
      url: job.url,
      previousScreenshotUrl: job.previousScreenshotUrl || null,
      targetSelector: job.targetSelector || null,
      fullPage: true,
      waitForTimeoutMs: 2500,
      authorization: env.MODAL_API_KEY ? `Bearer ${env.MODAL_API_KEY}` : undefined,
    };

    console.log(`[Crawler] Delegating browser crawl to Modal: ${job.url}`);
    const resp = await fetch(env.MODAL_CRAWLER_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      console.warn(
        `[Crawler Modal Error] Status ${resp.status}: ${errText.slice(0, 300)}`,
      );
      return null;
    }

    const data: any = await resp.json();
    if (data.error) {
      console.warn(`[Crawler Modal Service Error]: ${data.error}`);
      return null;
    }

    let screenshotBuffer: Uint8Array | undefined;
    if (data.screenshotBase64) {
      screenshotBuffer = base64ToUint8Array(data.screenshotBase64);
    }

    let diffMaskBuffer: Uint8Array | undefined;
    if (data.diffMaskBase64) {
      diffMaskBuffer = base64ToUint8Array(data.diffMaskBase64);
    }

    return {
      rawHtml: data.rawHtml || "",
      cleanText: data.cleanText || "",
      sha256Hash: data.sha256Hash || "",
      screenshotBuffer,
      diffMaskBuffer,
      httpStatus: typeof data.httpStatus === "number" ? data.httpStatus : 200,
      usedBrowser: true,
      visualDiff: data.visualDiff,
    };
  } catch (err: any) {
    console.warn(`[Crawler Modal Exception] ${err?.message || err}`);
    return null;
  }
}

/**
 * Safe fetch wrapper that:
 * 1. Validates destination hostname against SSRF / internal IP ranges.
 * 2. Follows redirects manually (up to maxRedirects hops), re-validating
 *    the hostname on every redirect hop to prevent SSRF via open redirects.
 */
export async function safeFetchWithSsrfCheck(
  url: string,
  init: RequestInit = {},
  maxRedirects = 5,
): Promise<{ response: Response; finalUrl: string }> {
  let currentUrl = url;
  let remainingRedirects = maxRedirects;

  while (true) {
    let parsed: URL;
    try {
      parsed = new URL(currentUrl);
    } catch (err: any) {
      throw new Error(`Invalid URL: ${currentUrl}`);
    }

    if (isPrivateOrInternalHost(parsed.hostname)) {
      throw new Error(
        `SSRF Guard: Target hostname "${parsed.hostname}" is a private or internal network address`,
      );
    }

    const resp = await fetch(currentUrl, {
      ...init,
      redirect: "manual",
    });

    const isRedirect =
      resp.status === 301 ||
      resp.status === 302 ||
      resp.status === 303 ||
      resp.status === 307 ||
      resp.status === 308;

    if (isRedirect) {
      const location = resp.headers.get("Location");
      if (!location) {
        return { response: resp, finalUrl: currentUrl };
      }
      if (remainingRedirects <= 0) {
        throw new Error("Too many redirects (exceeded limit of 5)");
      }
      remainingRedirects--;
      currentUrl = new URL(location, currentUrl).href;
      continue;
    }

    return { response: resp, finalUrl: currentUrl };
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
      const { response: res } = await safeFetchWithSsrfCheck(targetUrl, {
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
  const hasBrowserConfigured =
    Boolean(env.MODAL_CRAWLER_URL) || Boolean(env.BROWSER);

  // Review Fix 3: Pipeline affinity guard ("pipeline: fetch" | "browser")
  // If this surface was previously confirmed to require the browser pipeline (e.g. client-hydrated SPA),
  // skip fast-fetch DOM comparison so browser-built baselines are diffed like-with-like against browser DOM!
  const isDirectBrowserPipeline =
    job.renderPipeline === "browser" && hasBrowserConfigured;

  let fastFetchFailed = isDirectBrowserPipeline;
  if (!isDirectBrowserPipeline) {
    try {
      const { response: res } = await safeFetchWithSsrfCheck(targetUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9", // 2C: suppress geo-personalised content
          Cookie:
            "stripe_country=US; country=US; preferred_locale=en-US; locale=en; lang=en;",
          "ngrok-skip-browser-warning": "true",
        },
        signal: AbortSignal.timeout(10000),
      });
      httpStatus = res.status;

      // Review Fix 2: 401/403/challenges fall through to browser/Modal stealth.
      // 429 (rate-limit) and 5xx (server down) MUST NOT fall through to browser to protect browser quota!
      if (res.status === 401 || res.status === 403) {
        console.warn(
          `[Crawler] HTTP ${res.status} for ${job.url} on fast fetch — falling through to browser rendering with stealth/cookies.`,
        );
        rawHtml = "";
        fastFetchFailed = true;
      } else if (res.status === 429 || res.status >= 500) {
        console.warn(
          `[Crawler] HTTP ${res.status} for ${job.url} on fast fetch — server error/rate-limit. Bypassing browser fallback to preserve quota.`,
        );
        return {
          rawHtml: "",
          cleanText: job.previousText || "",
          sha256Hash: job.previousHash || "",
          screenshotBuffer: undefined,
          screenshotError: `Target returned HTTP ${res.status} on fast fetch (preserving baseline for queue retry)`,
          httpStatus: res.status,
          usedBrowser: false,
          renderPipeline: "fetch",
        };
      } else if (res.ok || res.status === 304) {
        rawHtml = await res.text();
      }
    } catch (fetchErr: any) {
      console.warn(
        "[Crawler] Fast HTTP fetch notice, fallback to browser:",
        fetchErr?.message || fetchErr,
      );
      httpStatus = 502; // network-level failure
      fastFetchFailed = true;
    }

    // Detect Bot Challenge Pages (Item 28: Cloudflare, DataDome, PerimeterX/HUMAN, Akamai, AWS WAF)
    const isBotChallenge = isBotChallengeContent(rawHtml);
    if (isBotChallenge) {
      console.warn(
        `[Crawler] Anti-bot challenge detected in fast fetch for ${job.url}. Falling through to browser rendering.`,
      );
      rawHtml = "";
      fastFetchFailed = true;
    }
  }

  // If fast fetch returned no body or failed AND browser is not available, preserve previous hash
  if ((!rawHtml || fastFetchFailed) && !hasBrowserConfigured) {
    console.log(
      `[Crawler] Fast fetch failed/empty for ${job.url} and no browser configured. Preserving previous hash.`,
    );
    return {
      rawHtml: "",
      cleanText: "",
      sha256Hash: job.previousHash || "",
      screenshotBuffer: undefined,
      screenshotError: fastFetchFailed
        ? `HTTP ${httpStatus} / challenge without browser configured`
        : "Empty body",
      httpStatus: httpStatus || 502,
      usedBrowser: false,
    };
  }

  // Normalize content using unified edge-safe normalizer if rawHtml is present
  let cleanText = "";
  let sha256Hash = job.previousHash || "";

  if (rawHtml) {
    const normalized = await normalizeHtml(rawHtml);
    cleanText = normalized.cleanText;
    sha256Hash = normalized.sha256Hash;

    // Review Fix 1: Suppressed Hash Memo check on fast fetch
    // If the hash matches the suppressedHash memo from a prior crawl, skip re-evaluating the diff!
    if (job.suppressedHash && sha256Hash === job.suppressedHash) {
      console.log(
        `[Crawler Memo] Content hash (${sha256Hash}) matches previously suppressed hash memo for ${job.url}. Skipping diff re-evaluation and browser launch.`,
      );
      return {
        rawHtml,
        cleanText,
        sha256Hash,
        screenshotBuffer: undefined,
        httpStatus: httpStatus || 200,
        usedBrowser: false,
        isSuppressedMemo: true,
        renderPipeline: "fetch",
      };
    }

    // Detect Client-Side Crashes (Next.js client exceptions, Linear load errors, 502/503 error text)
    if (isClientCrashContent(rawHtml, cleanText)) {
      console.warn(
        `[Crawler] Client crash detected on ${job.url} — suppressing diff and preserving previous hash.`,
      );
      return {
        rawHtml,
        cleanText: job.previousText || cleanText,
        sha256Hash: job.previousHash || sha256Hash,
        screenshotBuffer: undefined,
        screenshotError:
          "Client-side exception / runtime error on competitor page",
        httpStatus: 500, // Mark as error so change generation is suppressed
        usedBrowser: false,
      };
    }

    // Treat confirmed soft-404 pages as HTTP 404 to trigger error backoff
    if (normalized.isSoft404 && httpStatus === 200) {
      console.warn(
        `[Crawler] Soft-404 detected for ${job.url}. Treating as HTTP 404.`,
      );
      httpStatus = 404;
    }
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

  // DOM Diff Pre-Check before Screenshot:
  // If we have baseline text from a previous crawl, run noise-suppression diffing
  // BEFORE deciding whether to launch the browser and capture a screenshot.
  // This prevents expensive browser launches on raw hash mismatches caused by
  // minor counter ticks, date formats, or non-semantic DOM shifts.
  let hasMeaningfulDomChange = true;
  let domDiffReason: string | undefined = undefined;

  if (
    job.previousText &&
    !hasNoBaselineScreenshot &&
    !isClientRenderedSpa &&
    !isDirectBrowserPipeline
  ) {
    const preDiff = computeFilteredDiff(job.previousText, cleanText);
    hasMeaningfulDomChange = preDiff.hasMeaningfulChange;
    domDiffReason = preDiff.suppressionReason;

    if (!hasMeaningfulDomChange) {
      console.log(
        `[Crawler] Pre-screenshot DOM diff check: No meaningful change for ${job.url} (${domDiffReason || `Jaccard: ${(preDiff.jaccardSimilarity * 100).toFixed(1)}%`}). Skipping screenshot.`,
      );
      // Align hash & cleanText to previous snapshot so downstream doesn't trigger false diffs
      sha256Hash = job.previousHash || sha256Hash;
      cleanText = job.previousText;
    }
  }

  const isChangedOrInitial =
    !job.previousHash ||
    hasNoBaselineScreenshot ||
    hasMeaningfulDomChange;

  // SPA Bundle Fingerprint Caching (Free Tier 10 min/day browser quota guard):
  // If this is an SPA, we already have baseline text (>150 chars) and baseline screenshot,
  // check if the static asset bundles (scripts, styles, buildId) have changed in rawHtml.
  let isSpaBundleUnchanged = false;
  let currentSpaFingerprint = "";
  if (
    isClientRenderedSpa &&
    !hasNoBaselineScreenshot &&
    job.previousText &&
    job.previousText.length >= 150
  ) {
    currentSpaFingerprint = extractSpaBundleFingerprint(rawHtml);
    if (
      job.previousText.includes(`[spa_fingerprint:${currentSpaFingerprint}]`)
    ) {
      isSpaBundleUnchanged = true;
      console.log(
        `[Crawler] SPA bundle fingerprint unchanged (${currentSpaFingerprint}) for ${job.url}. Skipping browser render to preserve 10 min/day Free Tier budget.`,
      );
      cleanText = job.previousText;
      sha256Hash = job.previousHash || sha256Hash;
    }
  }

  const shouldRunBrowser =
    !isSpaBundleUnchanged &&
    (isDirectBrowserPipeline ||
      isChangedOrInitial ||
      isClientRenderedSpa ||
      fastFetchFailed ||
      !rawHtml) &&
    captureScreenshotIfChanged &&
    hasBrowserConfigured;

  let diffMaskBuffer: Uint8Array | ArrayBuffer | undefined = undefined;

  if (shouldRunBrowser) {
    let handledByModal = false;

    // 1. Primary path: Route to Modal Serverless Playwright if configured
    // This provides 50+ concurrency, zero 429 rate limits, anti-bot stealth bypass, and bounding-box diff masks
    if (env.MODAL_CRAWLER_URL) {
      try {
        const modalRes = await crawlViaModal(job, env);
        if (modalRes && (modalRes.screenshotBuffer || modalRes.cleanText)) {
          handledByModal = true;
          usedBrowser = true;
          screenshotBuffer = modalRes.screenshotBuffer;
          diffMaskBuffer = modalRes.diffMaskBuffer;
          visualDiff = modalRes.visualDiff;
          if (modalRes.rawHtml && modalRes.rawHtml.length > 50) {
            rawHtml = modalRes.rawHtml;
            // CRITICAL FIX: Run Modal HTML through the unified normalizeHtml TypeScript pipeline
            // so text lines, stripped tags, and sha256Hash are 100% byte-for-byte identical with Fast Fetch!
            const normalized = await normalizeHtml(rawHtml);
            cleanText = normalized.cleanText;
            sha256Hash = normalized.sha256Hash;
          } else if (modalRes.cleanText && modalRes.cleanText.length > 50) {
            cleanText = normalizeExtractedText(modalRes.cleanText);
            sha256Hash = modalRes.sha256Hash;
          }
          if (modalRes.httpStatus && modalRes.httpStatus !== 200) {
            httpStatus = modalRes.httpStatus;
          }
          console.log(`[Crawler] Modal serverless crawl succeeded for ${job.url}`);
        }
      } catch (modalErr) {
        console.warn(
          `[Crawler] Modal crawl attempt failed for ${job.url}. Falling back to Cloudflare browser:`,
          modalErr,
        );
      }
    }

    // 2. Fallback / Secondary path: Cloudflare Browser Rendering
    if (!handledByModal && env.BROWSER) {
      try {
        usedBrowser = true;
        const capture = await captureScreenshot(job.url, env, {
          previousScreenshotUrl: job.previousScreenshotUrl,
          targetSelector: job.targetSelector,
        });

        // Edge Case 2: Check if browser render was intercepted by an anti-bot challenge
        if (
          isBotChallengeContent(capture.rawHtml || "") ||
          isBotChallengeContent(capture.visibleText || "")
        ) {
          console.warn(
            `[Crawler] Anti-bot challenge detected in browser render for ${job.url}. Suppressing diff.`,
          );
          screenshotError =
            "Blocked by anti-bot challenge in browser (Cloudflare/DataDome/PerimeterX/WAF)";
          cleanText = job.previousText || cleanText;
          sha256Hash = job.previousHash || sha256Hash;
          screenshotBuffer = undefined;
        } else {
          screenshotBuffer = capture.screenshotBuffer;
          visualDiff = capture.visualDiff;
          if (capture.rawHtml && capture.rawHtml.length > 50) {
            rawHtml = capture.rawHtml;
            // CRITICAL FIX: Run DOM HTML through the unified normalizeHtml TypeScript pipeline
            // so text lines, stripped tags, and sha256Hash are 100% byte-for-byte identical across Fast Fetch, Modal, and Browser!
            const normalized = await normalizeHtml(rawHtml);
            cleanText = normalized.cleanText;
            sha256Hash = normalized.sha256Hash;
          } else if (capture.visibleText && capture.visibleText.length > 50) {
            // Edge Case 1: Normalize browser innerText with unified cleaning pipeline if rawHtml was unavailable
            cleanText = normalizeExtractedText(capture.visibleText);
            if (isClientRenderedSpa) {
              const fp =
                currentSpaFingerprint || extractSpaBundleFingerprint(rawHtml);
              cleanText = `${cleanText}\n[spa_fingerprint:${fp}]`;
            }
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

          // Edge Case 7: Re-evaluate soft-404 on browser-rendered DOM
          if (
            isSoft404Content(capture.rawHtml || "", cleanText) &&
            httpStatus === 200
          ) {
            console.warn(
              `[Crawler] Soft-404 detected in browser render for ${job.url}. Treating as HTTP 404.`,
            );
            httpStatus = 404;
          }
        }
      } catch (bErr: any) {
        screenshotError = bErr instanceof Error ? bErr.message : String(bErr);
        const isRateLimit =
          bErr instanceof BrowserRateLimitError ||
          bErr?.name === "BrowserRateLimitError" ||
          bErr?.message?.includes("429") ||
          /rate\s*limit/i.test(bErr?.message || "");

        console.warn(
          `[Crawler Browser Capture Notice] URL: ${job.url}, Reason: ${screenshotError} (rateLimited: ${isRateLimit})`,
        );

        // Decouple Screenshot from Text Extraction under Free Tier:
        // If we already successfully fetched rawHtml and extracted cleanText via fast HTTP in Phase 1,
        // DO NOT fail the job on screenshot 429/errors! We gracefully degrade:
        // keep cleanText and rawHtml, record screenshotError, and proceed to diffing, AI analysis,
        // and callback to save the snapshot.
        //
        // We ONLY re-throw if content extraction strictly depends on the browser
        // (e.g. client-rendered SPA with empty root container or no cleanText extracted).
        const hasMeaningfulFastContent =
          cleanText && cleanText.trim().length > 50 && !isClientRenderedSpa;

        if (!hasMeaningfulFastContent) {
          // Content extraction truly requires browser. Re-throw rate limit error so queue can retry.
          throw bErr;
        }
      }
    }
  }

  // Only re-throw to retry the queue job if content extraction truly requires the browser
  // (e.g. client-rendered SPA with empty root container, or empty body with no text).
  // If rawHtml and cleanText were already fetched successfully via fast HTTP, save the HTML snapshot
  // and proceed cleanly, rather than triggering a cascading retry storm that crashes into DLQ.
  if (
    (isClientRenderedSpa || !cleanText) &&
    !screenshotBuffer &&
    !isSpaBundleUnchanged
  ) {
    console.error(
      `[Crawler Browser Retry] Content extraction required browser for ${job.url} but failed: ${screenshotError}. Re-throwing to trigger queue retry.`,
    );
    throw new Error(
      `Browser capture required for ${job.url} but failed: ${screenshotError}`,
    );
  }

  if (screenshotError) {
    console.warn(
      `[Crawler Screenshot Notice] Screenshot unavailable for ${job.url} (${screenshotError}). Continuing with HTML/text snapshot.`,
    );
  }

  return {
    rawHtml,
    cleanText,
    sha256Hash,
    screenshotBuffer,
    diffMaskBuffer,
    screenshotError,
    httpStatus,
    usedBrowser,
    visualDiff,
    isSuppressedMemo: Boolean(job.suppressedHash && sha256Hash === job.suppressedHash),
    renderPipeline: usedBrowser || isClientRenderedSpa || job.renderPipeline === "browser" ? "browser" : "fetch",
  };
}
