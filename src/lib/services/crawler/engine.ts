import { normalizeHtml } from "./normalizer";
import { computeTextDiff } from "./diff";
import { analyzeCompetitorChange } from "../ai/gemini";
import { storageService } from "../storage";
import { sendHighImpactAlertEmail } from "../email/resend";
import { sendDiscordWebhook, sendSlackWebhook } from "../webhooks/dispatcher";
import { captureAndStoreScreenshot } from "./screenshot";
import { db, schema } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { Change, CompetitorPage } from "@/lib/mock-data/types";
import { getCompetitorById } from "../competitors";
import { addChange } from "../changes";
import { recordGlobalChange, recordGlobalSnapshot } from "../vault";
import { safeIsoString } from "@/lib/utils";
import { logger } from "@/lib/observability/logger";
import { MemoryCache } from "@/lib/cache/memory-cache";
import { inferPageType } from "@/lib/utils/url-validator";

export interface CrawlExecutionParams {
  competitorId: string;
  pageId?: string;
  competitorName?: string;
  domain?: string;
  url?: string;
  path?: string;
  pageType?:
    | "homepage"
    | "pricing"
    | "features"
    | "changelog"
    | "docs"
    | "landing-page"
    | "other";
  forceScreenshot?: boolean;
  previousHash?: string;
  previousScreenshotUrl?: string;
}

export interface CrawlExecutionResult {
  competitorId: string;
  pageId: string;
  competitorName: string;
  url: string;
  path: string;
  hasChange: boolean;
  isInitialBaseline?: boolean;
  change?: Change;
  sha256Hash: string;
  screenshotUrl?: string;
  durationMs: number;
}

export interface StoredSnapshot {
  id: string;
  pageId: string;
  competitorId: string;
  cleanText: string;
  cleanTextHash: string;
  rawHtmlHash: string;
  storageUrlHtml?: string;
  storageUrlScreenshot?: string;
  capturedAt: string;
}

// In-memory snapshot cache for fast lookup during session
const memorySnapshots = new Map<string, StoredSnapshot>();

/**
 * Retrieves the latest prior snapshot for a competitor page
 */
async function getPreviousSnapshot(
  competitorId: string,
  pageId: string,
): Promise<StoredSnapshot | null> {
  const cacheKey = `${competitorId}:${pageId}`;

  // 1. Prioritize Database (single source of truth across serverless instances)
  if (db) {
    try {
      const record = await db.query.snapshots.findFirst({
        where: eq(schema.snapshots.competitorPageId, pageId),
        orderBy: [desc(schema.snapshots.createdAt)],
      });
      if (record) {
        const snap: StoredSnapshot = {
          id: record.id,
          pageId: record.competitorPageId,
          competitorId,
          cleanText: record.textContentSnippet || "",
          cleanTextHash: record.cleanTextHash,
          rawHtmlHash: record.rawHtmlHash,
          storageUrlHtml: record.storageUrlHtml || undefined,
          storageUrlScreenshot: record.storageUrlScreenshot || undefined,
          capturedAt: safeIsoString(record.createdAt),
        };
        memorySnapshots.set(cacheKey, snap);
        return snap;
      }
    } catch (err) {
      console.warn("[Crawl Engine] DB snapshot lookup fallback:", err);
    }
  }

  // 2. Fallback to in-memory store if DB is offline or returned no records
  if (memorySnapshots.has(cacheKey)) {
    return memorySnapshots.get(cacheKey)!;
  }

  return null;
}

/**
 * Saves a new historical snapshot to the in-memory cache and DB
 */
async function saveSnapshot(snapshot: StoredSnapshot): Promise<void> {
  const cacheKey = `${snapshot.competitorId}:${snapshot.pageId}`;
  memorySnapshots.set(cacheKey, snapshot);

  if (db) {
    try {
      await db.insert(schema.snapshots).values({
        id: snapshot.id,
        competitorPageId: snapshot.pageId,
        rawHtmlHash: snapshot.rawHtmlHash,
        cleanTextHash: snapshot.cleanTextHash,
        storageUrlHtml: snapshot.storageUrlHtml,
        storageUrlScreenshot: snapshot.storageUrlScreenshot,
        textContentSnippet: snapshot.cleanText,
        createdAt: new Date(snapshot.capturedAt),
      });
    } catch (dbErr) {
      console.warn("[Crawl Engine] DB snapshot insert skipped:", dbErr);
    }
  }
}

/**
 * Writes a crawl_run telemetry record to the database
 */
async function writeCrawlRun(params: {
  id: string;
  competitorPageId: string;
  status: "completed" | "no_change" | "failed";
  httpStatus?: number;
  durationMs?: number;
  usedBrowser?: boolean;
  storageHtmlKey?: string;
  storageScreenshotKey?: string;
  errorMessage?: string;
}): Promise<void> {
  if (!db) return;
  try {
    await db.insert(schema.crawlRuns).values({
      id: params.id,
      competitorPageId: params.competitorPageId,
      status: params.status,
      httpStatus: params.httpStatus,
      executionDurationMs: params.durationMs,
      usedBrowserRendering: params.usedBrowser ?? false,
      storageHtmlKey: params.storageHtmlKey,
      storageScreenshotKey: params.storageScreenshotKey,
      errorMessage: params.errorMessage,
      startedAt: new Date(),
      completedAt: new Date(),
    });
  } catch (err) {
    console.warn("[Crawl Engine] crawlRuns insert skipped:", err);
  }
}

/**
 * Fetches email addresses for users in the competitor's organization with high-impact alerts enabled.
 */
async function getHighImpactAlertRecipients(
  competitorOrgId?: string,
): Promise<string[]> {
  if (db && competitorOrgId) {
    try {
      const orgUsers = await db.query.users.findMany({
        where: eq(schema.users.orgId, competitorOrgId),
      });

      if (orgUsers.length > 0) {
        const recipients: string[] = [];
        for (const user of orgUsers) {
          const pref = await db.query.userNotificationSettings.findFirst({
            where: eq(schema.userNotificationSettings.userId, user.id),
          });
          // Enabled by default if preference row does not exist
          if (!pref || pref.highImpactEmail) {
            recipients.push(user.email);
          }
        }
        if (recipients.length > 0) return recipients;
      }
    } catch (err) {
      console.warn(
        "[Crawl Engine] Could not fetch org notification recipients:",
        err,
      );
    }
  }

  // Development/fallback address only
  const fallback = process.env.ALERT_EMAIL || "";
  return fallback && process.env.NODE_ENV !== "production" ? [fallback] : [];
}

/**
 * Executes an end-to-end crawl run:
 * 1. Fetches target page HTML.
 * 2. Normalizes DOM and calculates current SHA-256 hash.
 * 3. Retrieves the REAL previous snapshot for this page.
 *    - If NO previous snapshot: Captures real live screenshot, stores Snapshot #1 as BASELINE. Returns `hasChange: false`.
 *    - If previous snapshot exists & hash is identical: Returns `hasChange: false`.
 *    - If previous snapshot exists & hash is different: Computes real diff, captures new screenshot,
 *      invokes Gemini AI, persists a genuine Change + Alert record to DB.
 */
export async function runCompetitorCrawl(
  params: CrawlExecutionParams,
): Promise<CrawlExecutionResult> {
  const startTime = Date.now();
  const crawlRunId = `run-${Date.now()}-${params.competitorId}`;

  // 1. Resolve competitor & page info
  let competitorName = params.competitorName || "Competitor";
  let domain = params.domain || "example.com";
  let competitorOrgId: string | undefined;
  let defaultUrl =
    params.url ||
    (params.domain ? `https://${params.domain}` : "https://example.com");

  try {
    if (db) {
      const compDb = await db.query.competitors.findFirst({
        where: eq(schema.competitors.id, params.competitorId),
      });
      if (compDb) {
        competitorOrgId = compDb.orgId || undefined;
        if (!params.competitorName) competitorName = compDb.name;
        if (!params.domain) domain = compDb.domain;
        defaultUrl = `https://${compDb.domain}`;
      }
    }
  } catch (err) {
    console.warn("[Crawl Engine] Error looking up competitor DB record:", err);
  }

  if (!params.domain || !params.competitorName) {
    try {
      const comp = await getCompetitorById(params.competitorId);
      if (comp) {
        competitorName = comp.name;
        domain = comp.domain;
        defaultUrl = `https://${comp.domain}`;
      }
    } catch (err) {
      console.warn("[Crawl Engine] Error looking up competitor:", err);
    }
  }

  const cleanDomain = domain.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const targetUrl =
    params.url || (cleanDomain ? `https://${cleanDomain}` : defaultUrl);
  const parsedUrl = new URL(
    targetUrl.startsWith("http") ? targetUrl : `https://${targetUrl}`,
  );
  const path = params.path || parsedUrl.pathname || "/";
  const pageType = params.pageType || inferPageType(path) || "homepage";
  const cleanPathSlug =
    path === "/" || !path || path.trim() === ""
      ? "root"
      : path.replace(/^\//, "").replace(/[^a-zA-Z0-9]/g, "_") || "root";
  const pageId =
    params.pageId || `page-${params.competitorId}-${cleanPathSlug}`;

  // Ensure competitor and competitorPage records exist in DB before snapshot/crawl_run insertion
  if (db) {
    try {
      const existingPage = await db.query.competitorPages.findFirst({
        where: eq(schema.competitorPages.id, pageId),
      });
      if (!existingPage) {
        await db
          .insert(schema.organizations)
          .values({
            id: competitorOrgId || "demo-org",
            name: "Demo Workspace",
            tier: "pro",
          })
          .onConflictDoNothing();

        let cleanDom = "example.com";
        try {
          cleanDom = new URL(targetUrl).hostname;
        } catch {
          // fallback
        }

        await db
          .insert(schema.competitors)
          .values({
            id: params.competitorId,
            orgId: competitorOrgId || "demo-org",
            name: competitorName || params.competitorId,
            domain: cleanDom,
            industry: "Technology",
          })
          .onConflictDoNothing();

        await db
          .insert(schema.competitorPages)
          .values({
            id: pageId,
            competitorId: params.competitorId,
            url: targetUrl,
            path: path || "/",
            pageType,
          })
          .onConflictDoNothing();
      }
    } catch (e) {
      console.warn("[Crawl Engine] ensureCompetitorPageExists notice:", e);
    }
  }

  logger.info(
    `[Crawl Engine] Starting crawl for ${competitorName} (${targetUrl})`,
    {
      service: "crawler-engine",
      competitorId: params.competitorId,
      pageId,
      url: targetUrl,
      orgId: competitorOrgId,
    },
  );

  // 2. Fetch live website HTML
  let rawHtml = "";
  let httpStatus = 200;
  let fetchFailed = false;
  let fetchErrorMessage = "";

  const browserUserAgent =
    process.env.CRAWLER_USER_AGENT ||
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

  let fetchUrl = process.env.CRAWLER_PROXY_URL
    ? `${process.env.CRAWLER_PROXY_URL}${encodeURIComponent(targetUrl)}`
    : targetUrl;

  // In development: if target domain is a local ngrok/tunnel, fetch HTML from local upstream (port 4444)
  // to avoid institutional network / Fortinet DNS blocks on localhost, while Cloudflare Worker captures screenshot via public tunnel!
  if (
    process.env.NODE_ENV !== "production" &&
    (cleanDomain.includes("ngrok-free.app") ||
      cleanDomain.includes("ngrok.io") ||
      cleanDomain.includes("trycloudflare.com"))
  ) {
    try {
      const parsedTarget = new URL(targetUrl);
      fetchUrl = `http://127.0.0.1:4444${parsedTarget.pathname}${parsedTarget.search}`;
    } catch {}
  }

  try {
    const response = await fetch(fetchUrl, {
      headers: {
        "User-Agent": browserUserAgent,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
        "ngrok-skip-browser-warning": "true",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    httpStatus = response.status;
    if (!response.ok) {
      fetchFailed = true;
      fetchErrorMessage = `Target server returned HTTP ${response.status} ${response.statusText}`;
    } else {
      rawHtml = await response.text();
    }
  } catch (error) {
    fetchFailed = true;
    fetchErrorMessage =
      error instanceof Error
        ? error.message
        : "Network connection or DNS failure";
  }

  // If network or server error occurred, record failure and preserve baseline snapshot. NEVER diff against fake placeholder DOM!
  if (fetchFailed || !rawHtml) {
    logger.warn(
      `[Crawl Engine] Direct fetch failed for ${targetUrl}: ${fetchErrorMessage}. Recording run failure and preserving baseline snapshot.`,
      { competitorId: params.competitorId, url: targetUrl },
    );
    await writeCrawlRun({
      id: crawlRunId,
      competitorPageId: pageId,
      status: "failed",
      httpStatus: httpStatus !== 200 ? httpStatus : 504,
      durationMs: Date.now() - startTime,
      usedBrowser: false,
      errorMessage: `Website fetch failed: ${fetchErrorMessage}`,
    });
    return {
      competitorId: params.competitorId,
      pageId,
      competitorName,
      url: targetUrl,
      path,
      hasChange: false,
      sha256Hash: "fetch_failed",
      durationMs: Date.now() - startTime,
    };
  }

  // 2b. Bot Protection & Anti-Scraping Challenge Detection
  const isBotChallenge =
    rawHtml.includes("cf-chl-bypass") ||
    rawHtml.includes("<title>Just a moment...</title>") ||
    rawHtml.includes("Cloudflare Ray ID") ||
    rawHtml.includes("Attention Required! | Cloudflare") ||
    rawHtml.includes("Checking your browser before accessing") ||
    (httpStatus === 403 && rawHtml.toLowerCase().includes("cloudflare"));

  if (isBotChallenge) {
    logger.warn(
      `[Crawl Engine] Bot challenge / Cloudflare protection detected on ${targetUrl}. Skipping diff to prevent false alerts.`,
      { competitorId: params.competitorId, url: targetUrl },
    );
    await writeCrawlRun({
      id: crawlRunId,
      competitorPageId: pageId,
      status: "failed",
      httpStatus: 403,
      durationMs: Date.now() - startTime,
      usedBrowser: false,
      errorMessage:
        "Blocked by target website bot protection (Cloudflare/CAPTCHA challenge).",
    });
    return {
      competitorId: params.competitorId,
      pageId,
      competitorName,
      url: targetUrl,
      path,
      hasChange: false,
      sha256Hash: "blocked",
      durationMs: Date.now() - startTime,
    };
  }

  // 3. Normalize DOM & Compute SHA-256 Hash
  let normalized = {
    cleanHtml: "",
    cleanText: `${competitorName} - ${cleanDomain}${path}`,
    headings: [competitorName],
    pricingBlocks: [] as string[],
    ctaButtons: [] as string[],
    sha256Hash: "hash-" + Date.now(),
  };

  try {
    normalized = normalizeHtml(rawHtml);
  } catch (normErr) {
    console.warn("[Crawl Engine] Normalization error:", normErr);
  }

  // 3b. Ensure competitorPage record exists in DB to satisfy foreign key constraints
  if (db) {
    try {
      await db
        .insert(schema.competitorPages)
        .values({
          id: pageId,
          competitorId: params.competitorId,
          pageType: pageType,
          url: targetUrl,
          path: path,
          status: "active",
          discoveredVia: "manual",
          lastCrawledAt: new Date(),
        })
        .onConflictDoUpdate({
          target: schema.competitorPages.id,
          set: {
            lastCrawledAt: new Date(),
          },
        });
    } catch (pageErr) {
      console.warn("[Crawl Engine] Upsert competitorPage notice:", pageErr);
    }
  }

  // 4. Retrieve REAL Previous Snapshot
  const previousSnapshot = await getPreviousSnapshot(
    params.competitorId,
    pageId,
  );

  // CASE A: FIRST SCAN / INITIAL BASELINE (No prior snapshot exists)
  if (!previousSnapshot) {
    console.log(
      `[Crawl Engine] Initial baseline scan for ${competitorName} (${targetUrl}). Capturing live screenshot & baseline.`,
    );

    let baselineScreenshotUrl = "";
    let htmlStorageKey = "";
    try {
      const screenshotUpload = await captureAndStoreScreenshot({
        url: targetUrl,
        competitorId: params.competitorId,
        pageId: `${pageId}-baseline`,
      });
      baselineScreenshotUrl = screenshotUpload.url;
      const htmlUpload = await storageService.uploadHtmlSnapshot(
        params.competitorId,
        pageId,
        rawHtml,
      );
      htmlStorageKey = htmlUpload.key;
    } catch (storageErr) {
      console.warn(
        "[Crawl Engine] Supabase Storage upload error during baseline:",
        storageErr,
      );
      baselineScreenshotUrl = "";
    }

    const baselineSnapshot: StoredSnapshot = {
      id: `snap-${Date.now()}`,
      pageId,
      competitorId: params.competitorId,
      cleanText: normalized.cleanText,
      cleanTextHash: normalized.sha256Hash,
      rawHtmlHash: normalized.sha256Hash,
      storageUrlHtml: htmlStorageKey || undefined,
      storageUrlScreenshot: baselineScreenshotUrl,
      capturedAt: new Date().toISOString(),
    };
    await saveSnapshot(baselineSnapshot);

    // Sync baseline snapshot to Global Radar Vault
    try {
      await recordGlobalSnapshot({
        domain: cleanDomain,
        pageType,
        url: targetUrl,
        rawHtmlHash: normalized.sha256Hash,
        screenshotUrl: baselineScreenshotUrl,
        textSnippet: normalized.cleanText,
      });
    } catch (gSnapErr) {
      console.warn(
        "[Crawl Engine] Global baseline snapshot sync notice:",
        gSnapErr,
      );
    }

    // Sync to Shared Vault Architecture (vault_domains, vault_pages, vault_snapshots)
    try {
      const { memoryVaultDomains, memoryVaultPages, memoryVaultSnapshots } =
        await import("../vault-domain");
      const vDomId = `vdom_${cleanDomain.replace(/[^a-zA-Z0-9]/g, "_")}`;
      const vPageId = `vpage_${cleanDomain.replace(/[^a-zA-Z0-9]/g, "_")}_${pageType}`;

      if (db?.insert) {
        await db
          .insert(schema.vaultDomains)
          .values({
            id: vDomId,
            canonicalDomain: cleanDomain,
            name: params.competitorName || cleanDomain,
            crawlStatus: "active",
          })
          .onConflictDoNothing();

        await db
          .insert(schema.vaultPages)
          .values({
            id: vPageId,
            vaultDomainId: vDomId,
            pageType,
            sourceUrl: targetUrl,
            path: params.path || "/",
            lastCrawledAt: new Date(),
            lastCrawlStatus: "completed",
            lastSnapshotHash: normalized.sha256Hash,
            lastScreenshotUrl: baselineScreenshotUrl,
          })
          .onConflictDoNothing();

        await db
          .insert(schema.vaultSnapshots)
          .values({
            id: `vsnap_${baselineSnapshot.id}`,
            vaultPageId: vPageId,
            screenshotUrl: baselineScreenshotUrl,
            storageUrlHtml: htmlStorageKey || null,
            rawHtmlHash: normalized.sha256Hash,
            cleanTextHash: normalized.sha256Hash,
            extractedText: normalized.cleanText,
          })
          .onConflictDoNothing();
      }

      if (!memoryVaultDomains.has(cleanDomain)) {
        memoryVaultDomains.set(cleanDomain, {
          id: vDomId,
          canonicalDomain: cleanDomain,
          name: params.competitorName || cleanDomain,
          industry: "Technology",
          crawlStatus: "active",
          retryCount: 0,
          firstSeenAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }

      const existingPages = memoryVaultPages.get(vDomId) || [];
      const pageIndex = existingPages.findIndex((p) => p.id === vPageId);
      const updatedPage = {
        id: vPageId,
        vaultDomainId: vDomId,
        pageType,
        sourceUrl: targetUrl,
        path: params.path || "/",
        crawlFrequency: "daily" as const,
        lastCrawledAt: new Date().toISOString(),
        lastCrawlStatus: "completed" as const,
        lastSnapshotHash: normalized.sha256Hash,
        lastScreenshotUrl: baselineScreenshotUrl,
        retryCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (pageIndex >= 0) existingPages[pageIndex] = updatedPage;
      else existingPages.push(updatedPage);
      memoryVaultPages.set(vDomId, existingPages);

      const pageSnaps = memoryVaultSnapshots.get(vPageId) || [];
      pageSnaps.unshift({
        id: `vsnap_${baselineSnapshot.id}`,
        vaultPageId: vPageId,
        timestamp: new Date().toISOString(),
        screenshotUrl: baselineScreenshotUrl,
        rawHtmlHash: normalized.sha256Hash,
        cleanTextHash: normalized.sha256Hash,
        extractedText: normalized.cleanText,
        diffFromPrevious: null,
        httpStatus: 200,
        executionDurationMs: 1000,
        createdAt: new Date().toISOString(),
      });
      memoryVaultSnapshots.set(vPageId, pageSnaps);
    } catch (vSyncErr) {
      console.warn(
        "[Crawl Engine] Shared Vault baseline sync notice:",
        vSyncErr,
      );
    }

    if (db) {
      try {
        await db
          .update(schema.competitorPages)
          .set({
            lastScreenshotUrl: baselineScreenshotUrl,
            lastSnapshotHash: normalized.sha256Hash,
            lastCrawledAt: new Date(),
          })
          .where(eq(schema.competitorPages.id, pageId));
      } catch (pageUpdateErr) {
        console.warn(
          "[Crawl Engine] Update competitorPage baseline notice:",
          pageUpdateErr,
        );
      }
    }

    try {
      const { getSupabaseAdmin } = await import("@/lib/supabase/admin");
      const supabase = getSupabaseAdmin();
      if (supabase) {
        await supabase
          .from("competitor_pages")
          .update({
            last_screenshot_url: baselineScreenshotUrl || null,
            last_snapshot_hash: normalized.sha256Hash,
            last_crawled_at: new Date().toISOString(),
          })
          .eq("id", pageId);
      }
    } catch (sbErr) {
      console.warn(
        "[Crawl Engine] Supabase competitorPage baseline update notice:",
        sbErr,
      );
    }

    // Write crawlRun telemetry
    await writeCrawlRun({
      id: crawlRunId,
      competitorPageId: pageId,
      status: "no_change",
      httpStatus,
      durationMs: Date.now() - startTime,
      usedBrowser: false,
      storageHtmlKey: htmlStorageKey,
    });

    return {
      competitorId: params.competitorId,
      pageId,
      competitorName,
      url: targetUrl,
      path,
      hasChange: false,
      isInitialBaseline: true,
      sha256Hash: normalized.sha256Hash,
      screenshotUrl: baselineScreenshotUrl,
      durationMs: Date.now() - startTime,
    };
  }

  // CASE B: SUBSEQUENT SCAN - Content has NOT changed
  if (
    previousSnapshot.cleanTextHash === normalized.sha256Hash &&
    !params.forceScreenshot
  ) {
    console.log(
      `[Crawl Engine] No content change detected for ${competitorName} (${targetUrl}).`,
    );

    await writeCrawlRun({
      id: crawlRunId,
      competitorPageId: pageId,
      status: "no_change",
      httpStatus,
      durationMs: Date.now() - startTime,
      usedBrowser: false,
    });

    return {
      competitorId: params.competitorId,
      pageId,
      competitorName,
      url: targetUrl,
      path,
      hasChange: false,
      sha256Hash: normalized.sha256Hash,
      screenshotUrl: previousSnapshot.storageUrlScreenshot,
      durationMs: Date.now() - startTime,
    };
  }

  // CASE C: SUBSEQUENT SCAN - POTENTIAL CHANGE DETECTED
  // DIFF-FIRST CHECK: Compute text diff and check if there are real textual changes
  // BEFORE launching Puppeteer or consuming daily browser rendering quota!
  const diffResult = computeTextDiff(
    previousSnapshot.cleanText,
    normalized.cleanText,
  );
  const hasTextDiff =
    diffResult.addedLines.length > 0 || diffResult.removedLines.length > 0;

  if (!hasTextDiff && !params.forceScreenshot) {
    console.log(
      `[Crawl Engine] No textual diff for ${competitorName} (${targetUrl}). Skipping screenshot to preserve browser quota.`,
    );
    await writeCrawlRun({
      id: crawlRunId,
      competitorPageId: pageId,
      status: "no_change",
      httpStatus,
      durationMs: Date.now() - startTime,
      usedBrowser: false,
    });
    return {
      competitorId: params.competitorId,
      pageId,
      competitorName,
      url: targetUrl,
      path,
      hasChange: false,
      sha256Hash: normalized.sha256Hash,
      screenshotUrl: previousSnapshot.storageUrlScreenshot,
      durationMs: Date.now() - startTime,
    };
  }

  // 6. Run Gemini AI Analysis to verify change is meaningful (not random tokens or cosmetic noise)
  let aiOutput;
  try {
    aiOutput = await analyzeCompetitorChange({
      competitorName,
      domain: cleanDomain,
      pageType,
      url: targetUrl,
      previousText: previousSnapshot.cleanText,
      currentText: normalized.cleanText,
      addedLines:
        diffResult.addedLines.length > 0
          ? diffResult.addedLines
          : [normalized.cleanText.slice(0, 200)],
      removedLines:
        diffResult.removedLines.length > 0
          ? diffResult.removedLines
          : [previousSnapshot.cleanText.slice(0, 200)],
    });
  } catch (aiErr) {
    console.warn("[Crawl Engine] AI analysis fallback:", aiErr);
    aiOutput = {
      isMeaningfulChange: true,
      title: `${competitorName} updated ${path === "/" ? "homepage" : path} content`,
      type: (path.includes("pricing")
        ? "pricing"
        : "messaging") as Change["type"],
      impact: "medium" as const,
      beforeSnippet: previousSnapshot.cleanText.slice(0, 300),
      afterSnippet: normalized.cleanText.slice(0, 300),
      aiExplanation: `Monitored update detected on ${cleanDomain}${path}`,
      whyItMatters:
        "Content change captured during live comparison against previous baseline snapshot.",
      competitiveImplication: "Review updated messaging & positioning on site.",
      recommendedAction: "Review updated changes on competitor page.",
      riskScoreDelta: 2,
    };
  }

  // If AI determined the change is cosmetic or meaningless, exit early without taking screenshot or persisting change
  if (!aiOutput.isMeaningfulChange && !params.forceScreenshot) {
    logger.info(
      `[Crawl Engine] Content difference classified as non-meaningful/cosmetic by AI for ${targetUrl}. Skipping screenshot and alerts.`,
      {
        competitorId: params.competitorId,
        url: targetUrl,
        title: aiOutput.title,
      },
    );
    await writeCrawlRun({
      id: crawlRunId,
      competitorPageId: pageId,
      status: "no_change",
      httpStatus,
      durationMs: Date.now() - startTime,
      usedBrowser: false,
    });
    return {
      competitorId: params.competitorId,
      pageId,
      competitorName,
      url: targetUrl,
      path,
      hasChange: false,
      sha256Hash: normalized.sha256Hash,
      screenshotUrl: previousSnapshot.storageUrlScreenshot,
      durationMs: Date.now() - startTime,
    };
  }

  // 7. CONFIRMED MEANINGFUL CHANGE!
  // Now and only now do we spend browser rendering quota to capture live "After" screenshot
  console.log(
    `[Crawl Engine] Confirmed meaningful change for ${competitorName} (${targetUrl})! Capturing live screenshot & saving diff.`,
  );

  let newScreenshotUrl = "";
  let htmlStorageKey = "";
  try {
    const afterUpload = await captureAndStoreScreenshot({
      url: targetUrl,
      competitorId: params.competitorId,
      pageId,
    });
    newScreenshotUrl = afterUpload.url;
    const htmlUpload = await storageService.uploadHtmlSnapshot(
      params.competitorId,
      pageId,
      rawHtml,
    );
    htmlStorageKey = htmlUpload.key;
  } catch (storageErr) {
    console.warn(
      "[Crawl Engine] Supabase Storage snapshot error on change:",
      storageErr,
    );
    newScreenshotUrl = "";
  }

  // Save new snapshot (tenant)
  const currentSnapshot: StoredSnapshot = {
    id: `snap-${Date.now()}`,
    pageId,
    competitorId: params.competitorId,
    cleanText: normalized.cleanText,
    cleanTextHash: normalized.sha256Hash,
    rawHtmlHash: normalized.sha256Hash,
    storageUrlHtml: htmlStorageKey || undefined,
    storageUrlScreenshot: newScreenshotUrl,
    capturedAt: new Date().toISOString(),
  };
  await saveSnapshot(currentSnapshot);

  // Sync snapshot to Global Radar Vault
  try {
    await recordGlobalSnapshot({
      domain: cleanDomain,
      pageType,
      url: targetUrl,
      rawHtmlHash: normalized.sha256Hash,
      screenshotUrl: newScreenshotUrl,
      textSnippet: normalized.cleanText,
    });
  } catch (gSnapErr) {
    console.warn("[Crawl Engine] Global snapshot sync notice:", gSnapErr);
  }

  // Sync to Shared Vault Architecture (vault_pages, vault_snapshots)
  try {
    const { memoryVaultPages, memoryVaultSnapshots } =
      await import("../vault-domain");
    const vPageId = `vpage_${cleanDomain.replace(/[^a-zA-Z0-9]/g, "_")}_${pageType}`;

    if (db?.insert) {
      await db
        .insert(schema.vaultSnapshots)
        .values({
          id: `vsnap_${currentSnapshot.id}`,
          vaultPageId: vPageId,
          screenshotUrl: newScreenshotUrl,
          storageUrlHtml: htmlStorageKey || null,
          rawHtmlHash: normalized.sha256Hash,
          cleanTextHash: normalized.sha256Hash,
          extractedText: normalized.cleanText,
        })
        .onConflictDoNothing();

      await db
        .update(schema.vaultPages)
        .set({
          lastCrawledAt: new Date(),
          lastCrawlStatus: "completed",
          lastSnapshotHash: normalized.sha256Hash,
          lastScreenshotUrl: newScreenshotUrl,
        })
        .where(eq(schema.vaultPages.id, vPageId))
        .catch(() => {});
    }

    const pageSnaps = memoryVaultSnapshots.get(vPageId) || [];
    pageSnaps.unshift({
      id: `vsnap_${currentSnapshot.id}`,
      vaultPageId: vPageId,
      timestamp: new Date().toISOString(),
      screenshotUrl: newScreenshotUrl,
      rawHtmlHash: normalized.sha256Hash,
      cleanTextHash: normalized.sha256Hash,
      extractedText: normalized.cleanText,
      diffFromPrevious: null,
      httpStatus: 200,
      executionDurationMs: 1000,
      createdAt: new Date().toISOString(),
    });
    memoryVaultSnapshots.set(vPageId, pageSnaps);
  } catch (vSyncErr) {
    console.warn(
      "[Crawl Engine] Shared Vault recurring sync notice:",
      vSyncErr,
    );
  }

  if (db) {
    try {
      await db
        .update(schema.competitorPages)
        .set({
          lastScreenshotUrl: newScreenshotUrl,
          lastSnapshotHash: normalized.sha256Hash,
          lastCrawledAt: new Date(),
        })
        .where(eq(schema.competitorPages.id, pageId));
    } catch (pageUpdateErr) {
      console.warn(
        "[Crawl Engine] Update competitorPage change notice:",
        pageUpdateErr,
      );
    }
  }

  try {
    const { getSupabaseAdmin } = await import("@/lib/supabase/admin");
    const supabase = getSupabaseAdmin();
    if (supabase) {
      await supabase
        .from("competitor_pages")
        .update({
          last_screenshot_url: newScreenshotUrl || null,
          last_snapshot_hash: normalized.sha256Hash,
          last_crawled_at: new Date().toISOString(),
        })
        .eq("id", pageId);
    }
  } catch (sbErr) {
    console.warn(
      "[Crawl Engine] Supabase competitorPage change update notice:",
      sbErr,
    );
  }

  // 8. Construct Change record with actual Before & After screenshot URLs
  const changeRecord: Change = {
    id: `change-${Date.now()}`,
    competitorId: params.competitorId,
    competitorPageId: pageId,
    pagePath: path,
    type: aiOutput.type,
    title: aiOutput.title,
    before:
      diffResult.removedLines.join("\n") ||
      previousSnapshot.cleanText.slice(0, 300),
    after:
      diffResult.addedLines.join("\n") || normalized.cleanText.slice(0, 300),
    beforeScreenshotUrl: previousSnapshot.storageUrlScreenshot,
    afterScreenshotUrl: newScreenshotUrl,
    aiExplanation: aiOutput.aiExplanation,
    whyItMatters: aiOutput.whyItMatters,
    competitiveImplication: aiOutput.competitiveImplication,
    recommendedAction: aiOutput.recommendedAction,
    motiveDecoded: aiOutput.motiveDecoded,
    threatScore: aiOutput.threatScore,
    salesCounterScript: aiOutput.salesCounterScript,
    counterMove: aiOutput.counterMove,
    impact: aiOutput.impact,
    detectedAt: new Date().toISOString(),
    sourceUrl: targetUrl,
    reviewed: false,
  };

  // 9. Persist Change record to DB (previously missing!)
  await addChange(changeRecord);

  // 9b. Persist In-App Alert record to DB (visible in /app/alerts and top-nav notification badge)
  if (db) {
    try {
      const alertOrgId =
        competitorOrgId || process.env.DEFAULT_ORG_ID || "default-org";
      await db
        .insert(schema.alerts)
        .values({
          id: `alert-${changeRecord.id}`,
          orgId: alertOrgId,
          changeId: changeRecord.id,
          competitorId: changeRecord.competitorId,
          title: changeRecord.title,
          impact: changeRecord.impact,
          read: false,
          dismissed: false,
          sentEmail: aiOutput.impact === "high",
          createdAt: new Date(),
        })
        .onConflictDoNothing();
    } catch (alertErr) {
      console.warn("[Crawl Engine] In-app alert insert notice:", alertErr);
    }
  }

  // Invalidate bootstrap microcache so UI immediately displays new change and alert
  if (competitorOrgId) {
    MemoryCache.invalidateTag(`org:${competitorOrgId}`);
  }

  // Sync to Global Vault Timeline
  try {
    await recordGlobalChange({
      id: `gt-${changeRecord.id}`,
      domain: cleanDomain,
      pageType: pageType,
      changeType: changeRecord.type,
      title: changeRecord.title,
      beforeSnippet: changeRecord.before,
      afterSnippet: changeRecord.after,
      beforeScreenshotUrl: changeRecord.beforeScreenshotUrl,
      afterScreenshotUrl: changeRecord.afterScreenshotUrl,
      aiExplanation: changeRecord.aiExplanation,
      impact: changeRecord.impact,
      detectedAt: changeRecord.detectedAt,
    });
  } catch (vaultErr) {
    console.warn("[Crawl Engine] recordGlobalChange notice:", vaultErr);
  }

  // 10. Write crawlRun telemetry
  await writeCrawlRun({
    id: crawlRunId,
    competitorPageId: pageId,
    status: "completed",
    httpStatus,
    durationMs: Date.now() - startTime,
    usedBrowser: false,
    storageHtmlKey: htmlStorageKey,
  });

  // 11. If High Impact, dispatch Resend email notification and webhooks to real recipients
  if (aiOutput.impact === "high") {
    try {
      const recipients = await getHighImpactAlertRecipients(competitorOrgId);
      const changeUrl = `${process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com"}/app/changes/${changeRecord.id}`;

      for (const recipientEmail of recipients) {
        await sendHighImpactAlertEmail({
          to: recipientEmail,
          competitorName,
          competitorDomain: cleanDomain,
          changeTitle: aiOutput.title,
          changeType: aiOutput.type,
          impact: aiOutput.impact,
          aiExplanation: aiOutput.aiExplanation,
          whyItMatters: aiOutput.whyItMatters,
          recommendedAction: aiOutput.recommendedAction,
          changeUrl,
        });
      }

      // Dispatch to Slack & Discord webhooks strictly for this organization's members
      if (db && competitorOrgId) {
        try {
          const orgUsers = await db.query.users.findMany({
            where: eq(schema.users.orgId, competitorOrgId),
          });

          for (const u of orgUsers) {
            const s = await db.query.userNotificationSettings.findFirst({
              where: eq(schema.userNotificationSettings.userId, u.id),
            });
            if (!s) continue;

            const battlecardUrl = `${process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com"}/battlecards/${changeRecord.id}`;
            const webhookPayload = {
              competitorName,
              domain: cleanDomain,
              changeTitle: aiOutput.title,
              changeType: aiOutput.type,
              impact: aiOutput.impact,
              threatScore: aiOutput.threatScore,
              motiveDecoded: aiOutput.motiveDecoded,
              salesCounterScript: aiOutput.salesCounterScript,
              counterMove: aiOutput.counterMove,
              aiExplanation: aiOutput.aiExplanation,
              whyItMatters: aiOutput.whyItMatters,
              recommendedAction: aiOutput.recommendedAction,
              changeUrl,
              battlecardUrl,
            };

            if (s.discordWebhookUrl) {
              sendDiscordWebhook(s.discordWebhookUrl, webhookPayload).catch(
                () => {},
              );
            }
            if (s.slackWebhookUrl) {
              sendSlackWebhook(s.slackWebhookUrl, webhookPayload).catch(
                () => {},
              );
            }
          }
        } catch (hookErr) {
          console.warn("[Crawl Engine] Webhook dispatch notice:", hookErr);
        }
      }
    } catch (emailErr) {
      console.warn("[Crawl Engine] Email/Webhook dispatch skipped:", emailErr);
    }
  }

  return {
    competitorId: params.competitorId,
    pageId,
    competitorName,
    url: targetUrl,
    path,
    hasChange: aiOutput.isMeaningfulChange,
    change: changeRecord,
    sha256Hash: normalized.sha256Hash,
    screenshotUrl: newScreenshotUrl,
    durationMs: Date.now() - startTime,
  };
}

// ---------------------------------------------------------------------------
// Background Discovery — called fire-and-forget after domain entry
// ---------------------------------------------------------------------------

export interface DiscoveryResult {
  robotsPageId?: string;
  sitemapPageId?: string;
  discoveredPageCount: number;
}

/**
 * Fetches robots.txt and sitemap.xml for a newly added competitor, stores them
 * as `competitorPages` rows (pageType: "robots" / "sitemap"), captures a
 * screenshot of each via the crawler API, and then runs full route discovery
 * to register any high-value pages found in the sitemap.
 *
 * This is designed to run in the background (safeWaitUntil) after the
 * competitor entry API returns 201. It must not throw — all errors are caught.
 */
export async function triggerBackgroundDiscovery(
  competitorId: string,
  domain: string,
  competitorName?: string,
): Promise<DiscoveryResult> {
  const result: DiscoveryResult = { discoveredPageCount: 0 };
  const cleanDomain = domain.replace(/^https?:\/\//, "").replace(/\/$/, "");

  const { getSupabaseAdmin } = await import("@/lib/supabase/admin");
  const supabase = getSupabaseAdmin();

  // Helper: ensure a competitorPage row exists in both Drizzle and Supabase
  async function ensureInfraPage(
    pageType: "robots" | "sitemap",
    url: string,
    snapshotHash?: string,
  ): Promise<string> {
    const slug = pageType === "robots" ? "robots" : "sitemap";
    const pageId = `page-${competitorId}-${slug}`;
    const pagePath = pageType === "robots" ? "/robots.txt" : "/sitemap.xml";

    if (db) {
      try {
        await db
          .insert(schema.competitorPages)
          .values({
            id: pageId,
            competitorId,
            url,
            path: pagePath,
            pageType,
            status: "active",
            discoveredVia: "sitemap",
            lastSnapshotHash: snapshotHash,
            lastCrawledAt: new Date(),
          })
          .onConflictDoUpdate({
            target: schema.competitorPages.id,
            set: {
              lastSnapshotHash: snapshotHash,
              lastCrawledAt: new Date(),
            },
          });
      } catch (err) {
        logger.warn(
          `[Discovery] ensureInfraPage notice (${pageType}):`,
          err as any,
        );
      }
    }

    if (supabase) {
      try {
        await supabase.from("competitor_pages").upsert(
          {
            id: pageId,
            competitor_id: competitorId,
            url,
            path: pagePath,
            page_type: pageType,
            status: "active",
            discovered_via: "sitemap",
            last_snapshot_hash: snapshotHash || null,
            last_crawled_at: new Date().toISOString(),
          },
          { onConflict: "id" },
        );
      } catch (sbErr) {
        logger.warn(
          `[Discovery] Supabase ensureInfraPage notice:`,
          sbErr as any,
        );
      }
    }

    return pageId;
  }

  // 1. robots.txt
  const robotsUrl = `https://${cleanDomain}/robots.txt`;
  try {
    const robotsRes = await fetch(robotsUrl, {
      headers: { "User-Agent": "MotivechoBot/1.0 (+https://motivecho.com)" },
      signal: AbortSignal.timeout(6000),
    });
    if (robotsRes.ok) {
      const robotsText = await robotsRes.text();
      const robotsHash = await sha256Text(robotsText);
      const robotsPageId = await ensureInfraPage(
        "robots",
        robotsUrl,
        robotsHash,
      );
      result.robotsPageId = robotsPageId;
    }
  } catch (err) {
    logger.warn("[Discovery] robots.txt fetch notice:", err as any);
  }

  // 2. sitemap.xml
  const sitemapUrl = `https://${cleanDomain}/sitemap.xml`;
  try {
    const sitemapRes = await fetch(sitemapUrl, {
      headers: {
        "User-Agent": "MotivechoBot/1.0 (+https://motivecho.com)",
        Accept: "text/xml,application/xml,*/*",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (sitemapRes.ok) {
      const sitemapText = await sitemapRes.text();
      const sitemapHash = await sha256Text(sitemapText);
      const sitemapPageId = await ensureInfraPage(
        "sitemap",
        sitemapUrl,
        sitemapHash,
      );
      result.sitemapPageId = sitemapPageId;
    }
  } catch (err) {
    logger.warn("[Discovery] sitemap.xml fetch notice:", err as any);
  }

  // 3. Full route discovery — discover & register high-value pages from sitemap
  const discoveredRoutesToCrawl: Array<{
    url: string;
    path: string;
    pageType: any;
    pageId: string;
  }> = [];
  try {
    const { discoverCompetitorRoutes } = await import("./sitemap");
    const routes = await discoverCompetitorRoutes(cleanDomain, 15);

    for (const route of routes) {
      // Skip homepage (already registered) and infra pages
      if (route.path === "/" || route.pageType === "other") continue;
      const slug =
        route.path.replace(/^\//, "").replace(/[^a-zA-Z0-9]/g, "_") || "root";
      const routePageId = `page-${competitorId}-${slug}`;

      // Insert into Drizzle
      if (db) {
        try {
          await db
            .insert(schema.competitorPages)
            .values({
              id: routePageId,
              competitorId,
              url: route.url,
              path: route.path,
              pageType: route.pageType,
              status: "active",
              discoveredVia: route.discoveredVia,
            })
            .onConflictDoNothing();
        } catch (pageErr) {
          logger.warn(
            "[Discovery] Drizzle route upsert notice:",
            pageErr as any,
          );
        }
      }

      // Insert into Supabase PostgREST
      if (supabase) {
        try {
          await supabase.from("competitor_pages").upsert(
            {
              id: routePageId,
              competitor_id: competitorId,
              url: route.url,
              path: route.path,
              page_type: route.pageType,
              status: "active",
              discovered_via: route.discoveredVia,
            },
            { onConflict: "id" },
          );
        } catch (sbErr) {
          logger.warn(
            "[Discovery] Supabase route upsert notice:",
            sbErr as any,
          );
        }
      }

      result.discoveredPageCount++;
      if (discoveredRoutesToCrawl.length < 3) {
        discoveredRoutesToCrawl.push({
          url: route.url,
          path: route.path,
          pageType: route.pageType,
          pageId: routePageId,
        });
      }
    }
  } catch (discErr) {
    logger.warn("[Discovery] Route discovery notice:", discErr as any);
  }

  // 4. Capture baseline screenshots for the top high-value discovered routes (e.g. pricing, features)
  for (const item of discoveredRoutesToCrawl) {
    try {
      await runCompetitorCrawl({
        competitorId,
        pageId: item.pageId,
        competitorName,
        domain: cleanDomain,
        url: item.url,
        path: item.path,
        pageType: item.pageType,
        forceScreenshot: true,
      });
    } catch (routeCrawlErr) {
      logger.warn(
        `[Discovery] Baseline crawl for ${item.url} notice:`,
        routeCrawlErr as any,
      );
    }
  }

  logger.info(
    `[Discovery] Background discovery complete for ${cleanDomain}: robots=${!!result.robotsPageId}, sitemap=${!!result.sitemapPageId}, pages=${result.discoveredPageCount}`,
    { competitorId, domain: cleanDomain },
  );

  return result;
}

/** Compute SHA-256 hex of a text string (Node.js environment) */
async function sha256Text(text: string): Promise<string> {
  try {
    const { createHash } = await import("crypto");
    return createHash("sha256").update(text).digest("hex");
  } catch {
    // Edge fallback using Web Crypto
    const buf = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
}
