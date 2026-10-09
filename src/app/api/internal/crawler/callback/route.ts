import { NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendHighImpactAlertEmail } from "@/lib/services/email";
import { dispatchWebhookAlert } from "@/lib/services/webhooks";
import { normalizePageUrl } from "@/lib/utils/canonicalize";

function parseScore(val: any, fallback: number): number {
  if (typeof val === "number" && !isNaN(val)) {
    return Math.max(0, Math.min(100, Math.round(val)));
  }
  if (typeof val === "string") {
    const parsed = parseInt(val, 10);
    if (!isNaN(parsed)) {
      return Math.max(0, Math.min(100, parsed));
    }
  }
  return fallback;
}

function runBackground(fn: () => Promise<void> | void) {
  try {
    if (typeof after === "function") {
      after(fn);
      return;
    }
  } catch {
    // Falls back if invoked outside Next.js request store (e.g. vitest unit tests)
  }
  Promise.resolve().then(fn).catch(() => {});
}

async function executeTx<T>(callback: (tx: any) => Promise<T>): Promise<T> {
  if (typeof (prisma as any).$transaction === "function") {
    return (prisma as any).$transaction(callback);
  }
  return callback(prisma);
}

export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const expectedSecret = process.env.INTERNAL_API_SECRET;

  if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Item 17: Request timestamp validation (300-second window replay protection)
  const timestampHeader = request.headers.get("X-Signature-Timestamp");
  if (timestampHeader) {
    const timestampMs = Number(timestampHeader);
    if (isNaN(timestampMs) || Math.abs(Date.now() - timestampMs) > 300 * 1000) {
      return NextResponse.json(
        { error: "Request timestamp expired or invalid" },
        { status: 401 },
      );
    }
  }

  try {
    const body = await request.json();
    const {
      domainId,
      pageId,
      canonicalDomain,
      url,
      pageType,
      rawHtml,
      extractedText,
      sha256Hash,
      httpStatus,
      screenshotUrl,
      screenshotError,
      hasMeaningfulChange,
      isSuppressedMemo,
      renderPipeline,
      diff,
      aiOutput,
      durationMs,
    } = body;

    if (screenshotError) {
      console.warn(
        `[Crawler Callback Diagnostic] Screenshot unavailable for ${url} (${pageType}): ${screenshotError}`,
      );
    }

    if (!domainId || !url || !sha256Hash) {
      return NextResponse.json(
        { error: "Missing required crawl callback fields" },
        { status: 400 },
      );
    }

    // Resolve and validate Page ownership (Item 17)
    let resolvedPageId = pageId;
    let existingPage = null;
    if (resolvedPageId) {
      existingPage = await prisma.page.findUnique({
        where: { id: resolvedPageId },
        select: {
          id: true,
          domainId: true,
          lastSha256: true,
          suppressedSha256: true,
          renderPipeline: true,
        },
      });
      if (
        !existingPage ||
        (existingPage.domainId && existingPage.domainId !== domainId)
      ) {
        return NextResponse.json(
          { error: "Page not found or does not belong to specified domain" },
          { status: 400 },
        );
      }
    } else {
      const fetchedDomain = await prisma.domain.findUnique({
        where: { id: domainId },
        select: { canonicalDomain: true },
      });
      if (!fetchedDomain) {
        return NextResponse.json(
          { error: "Domain not found" },
          { status: 404 },
        );
      }
      let urlHostname: string;
      try {
        urlHostname = new URL(url).hostname.replace(/^www\./, "");
      } catch {
        return NextResponse.json(
          { error: "Invalid URL in callback" },
          { status: 400 },
        );
      }
      if (urlHostname !== fetchedDomain.canonicalDomain) {
        console.error(
          `[Crawler Callback Security] URL hostname mismatch: "${urlHostname}" vs expected "${fetchedDomain.canonicalDomain}"`,
        );
        return NextResponse.json(
          { error: "URL hostname mismatch" },
          { status: 400 },
        );
      }

      const normalizedUrl = normalizePageUrl(
        url,
        fetchedDomain.canonicalDomain,
      );

      const page = await prisma.page.findUnique({
        where: { domainId_url: { domainId, url: normalizedUrl } },
        select: {
          id: true,
          domainId: true,
          lastSha256: true,
          suppressedSha256: true,
          renderPipeline: true,
        },
      });
      if (page) {
        resolvedPageId = page.id;
        existingPage = page;
      } else {
        // Enforce maximum page cap per domain (2,000 pages) (Item 18)
        const domainPageCount = await prisma.page.count({
          where: { domainId },
        });
        if (domainPageCount >= 2000) {
          console.warn(
            `[Crawler Callback Cap] Domain ${domainId} reached ceiling of 2000 pages. Rejecting dynamic creation for ${normalizedUrl}`,
          );
          return NextResponse.json(
            { error: "Domain page ceiling reached (max 2,000 pages)" },
            { status: 429 },
          );
        }

        // Item 18: Dynamically discovered URLs in callback are stored as unmetered Vault catalog pages
        const newPage = await prisma.page.create({
          data: {
            domainId,
            url: normalizedUrl,
            pageType: pageType || "custom",
            isDiscovered: true,
            crawlFrequency: 1440,
            renderPipeline: renderPipeline || "fetch",
          },
        });
        resolvedPageId = newPage.id;
        existingPage = {
          id: newPage.id,
          domainId: newPage.domainId,
          lastSha256: null,
          suppressedSha256: null,
          renderPipeline: newPage.renderPipeline,
        };
      }
    }

    // Early exit for memoized suppressed hashes:
    // If the crawler confirmed this content matches page.suppressedSha256,
    // touch lastCrawledAt, keep baseline intact, and avoid redundant change creation.
    if (isSuppressedMemo) {
      console.log(
        `[Crawler Callback] Page ${resolvedPageId} matches suppressed hash memo (${sha256Hash}). Preserving baseline and skipping re-analysis.`,
      );
      await executeTx(async (tx) => {
        await tx.page.update({
          where: { id: resolvedPageId },
          data: {
            lastCrawledAt: new Date(),
            lastCrawlStatus: "success",
          },
        });
        await tx.domain.update({
          where: { id: domainId },
          data: {
            lastCrawledAt: new Date(),
            crawlStatus: "active",
          },
        });
        if (tx.crawlMetric) {
          await tx.crawlMetric
            .create({
              data: {
                domainId,
                pageId: resolvedPageId,
                httpStatus: httpStatus || 200,
                hasChange: false,
                screenshotCaptured: false,
                durationMs: typeof durationMs === "number" ? durationMs : null,
                isBaseline: false,
              },
            })
            .catch(() => {});
        }
      });

      return NextResponse.json({
        success: true,
        isSuppressedMemo: true,
      });
    }

    // Resolve authoritative baseline snapshot matching page.lastSha256 (Item 1)
    // Ensures previousText, previousHash, and screenshot baseline never drift
    let previousSnapshot = null;
    if (existingPage?.lastSha256) {
      previousSnapshot = await prisma.snapshot.findFirst({
        where: {
          pageId: resolvedPageId,
          sha256Hash: existingPage.lastSha256,
        },
        orderBy: { createdAt: "desc" },
      });
    }

    const latestSnapshot = await prisma.snapshot.findFirst({
      where: { pageId: resolvedPageId },
      orderBy: { createdAt: "desc" },
    });

    if (!previousSnapshot) {
      previousSnapshot = latestSnapshot;
    }

    // Idempotency guard (Item 11):
    // If the latest snapshot has the exact same hash and was created recently (< 15 mins),
    // treat this callback as an idempotent duplicate delivery (prevent duplicate changes & alerts)
    if (
      latestSnapshot &&
      latestSnapshot.sha256Hash === sha256Hash &&
      Date.now() - new Date(latestSnapshot.createdAt).getTime() < 15 * 60 * 1000
    ) {
      console.log(
        `[Crawler Callback] Idempotent duplicate callback for page ${resolvedPageId} (hash: ${sha256Hash}). Skipping duplicate change/snapshot.`,
      );
      return NextResponse.json({
        success: true,
        isDuplicate: true,
        snapshotId: latestSnapshot.id,
      });
    }

    // HTTP Status mapping
    const isHttpStatusSuccess =
      typeof httpStatus === "number" && httpStatus >= 200 && httpStatus < 400;
    const pageCrawlStatus = isHttpStatusSuccess
      ? "success"
      : httpStatus === 404
        ? "not_found"
        : httpStatus === 401 || httpStatus === 403
          ? "auth_required"
          : "crawl_failed";

    // Non-success HTTP status: record snapshot and update statuses atomically
    if (!isHttpStatusSuccess) {
      console.warn(
        `[Crawler Callback] Non-success HTTP status ${httpStatus} for page ${resolvedPageId} (${url}). Change generation suppressed.`,
      );
      const snapshot = await executeTx(async (tx) => {
        const snap = await tx.snapshot.create({
          data: {
            pageId: resolvedPageId,
            sha256Hash:
              sha256Hash || previousSnapshot?.sha256Hash || "error-hash",
            extractedText:
              extractedText || previousSnapshot?.extractedText || "",
            screenshotUrl: screenshotUrl || null,
            httpStatus: httpStatus || 200,
          },
        });
        await tx.page.update({
          where: { id: resolvedPageId },
          data: {
            lastCrawledAt: new Date(),
            lastCrawlStatus: pageCrawlStatus,
            lastSha256: previousSnapshot?.sha256Hash || sha256Hash,
          },
        });
        await tx.domain.update({
          where: { id: domainId },
          data: {
            lastCrawledAt: new Date(),
            crawlStatus: "active",
            lastError: `HTTP ${httpStatus} encountered on ${url}`,
          },
        });
        if (tx.crawlMetric) {
          await tx.crawlMetric
            .create({
              data: {
                domainId,
                pageId: resolvedPageId,
                httpStatus: httpStatus || 500,
                hasChange: false,
                screenshotCaptured: Boolean(screenshotUrl),
                durationMs: typeof durationMs === "number" ? durationMs : null,
                isBaseline: !previousSnapshot,
                error: `HTTP ${httpStatus}`,
              },
            })
            .catch(() => {});
        }
        return snap;
      });

      return NextResponse.json({
        success: true,
        httpStatus,
        lastCrawlStatus: pageCrawlStatus,
        snapshotId: snapshot.id,
      });
    }

    // Baseline capture: no previous snapshot exists
    if (!previousSnapshot) {
      console.log(
        `[Crawler Callback] Baseline captured for page ${resolvedPageId} (${url}). No change recorded.`,
      );
      const snapshot = await executeTx(async (tx) => {
        const snap = await tx.snapshot.create({
          data: {
            pageId: resolvedPageId,
            sha256Hash,
            extractedText: extractedText || "",
            screenshotUrl: screenshotUrl || null,
            httpStatus: httpStatus || 200,
          },
        });
        await tx.page.update({
          where: { id: resolvedPageId },
          data: {
            lastCrawledAt: new Date(),
            lastCrawlStatus: pageCrawlStatus,
            lastSha256: sha256Hash,
            suppressedSha256: null,
            renderPipeline: renderPipeline || "fetch",
          },
        });
        await tx.domain.update({
          where: { id: domainId },
          data: {
            lastCrawledAt: new Date(),
            crawlStatus: "active",
            lastError: null,
          },
        });
        if (tx.crawlMetric) {
          await tx.crawlMetric
            .create({
              data: {
                domainId,
                pageId: resolvedPageId,
                httpStatus: httpStatus || 200,
                hasChange: false,
                screenshotCaptured: Boolean(screenshotUrl),
                durationMs: typeof durationMs === "number" ? durationMs : null,
                isBaseline: true,
              },
            })
            .catch(() => {});
        }
        return snap;
      });

      return NextResponse.json({
        success: true,
        isBaseline: true,
        snapshotId: snapshot.id,
      });
    }

    // Visual confirmation gate
    // If visual comparison was executed and determined changes are visually near-identical (<0.8%),
    // suppress only if NOT an authoritative pricing/tier/limits change (Item 5).
    const visualGatePasses =
      !body.visualDiff ||
      body.visualDiff.isVisuallyChanged ||
      Boolean(diff?.isAuthoritativePricingChange ?? diff?.isHighIntent);

    if (!visualGatePasses) {
      console.log(
        `[Crawler Callback] Change suppressed by visual confirmation gate for ${url} (delta: ${body.visualDiff?.visualDiffPercentage}%). Baseline preserved, memo saved.`,
      );
      const snapshot = await executeTx(async (tx) => {
        const snap = await tx.snapshot.create({
          data: {
            pageId: resolvedPageId,
            sha256Hash,
            extractedText: extractedText || "",
            screenshotUrl: screenshotUrl || null,
            httpStatus: httpStatus || 200,
          },
        });
        await tx.page.update({
          where: { id: resolvedPageId },
          data: {
            lastCrawledAt: new Date(),
            lastCrawlStatus: pageCrawlStatus,
            lastSha256: previousSnapshot.sha256Hash, // PRESERVE BASELINE
            suppressedSha256: sha256Hash, // STORE SUPPRESSED MEMO
          },
        });
        await tx.domain.update({
          where: { id: domainId },
          data: {
            lastCrawledAt: new Date(),
            crawlStatus: "active",
            lastError: null,
          },
        });
        if (tx.crawlMetric) {
          await tx.crawlMetric
            .create({
              data: {
                domainId,
                pageId: resolvedPageId,
                httpStatus: httpStatus || 200,
                hasChange: false,
                screenshotCaptured: Boolean(screenshotUrl),
                durationMs: typeof durationMs === "number" ? durationMs : null,
                isBaseline: false,
              },
            })
            .catch(() => {});
        }
        return snap;
      });

      return NextResponse.json({
        success: true,
        isSuppressedVisualDiff: true,
        snapshotId: snapshot.id,
      });
    }

    // Layer 5: AI noise filter gate
    const isAiNoiseSuppressed =
      aiOutput &&
      (aiOutput.isMeaningfulChange === false ||
        (aiOutput.threatScore !== undefined &&
          aiOutput.threatScore <= 15 &&
          (aiOutput.relevanceScore === undefined || aiOutput.relevanceScore < 40)));

    if (isAiNoiseSuppressed) {
      console.log(
        `[Crawler Callback] Change rejected as noise by AI filter for ${url}. Baseline preserved, memo saved.`,
      );
      const snapshot = await executeTx(async (tx) => {
        const snap = await tx.snapshot.create({
          data: {
            pageId: resolvedPageId,
            sha256Hash,
            extractedText: extractedText || "",
            screenshotUrl: screenshotUrl || null,
            httpStatus: httpStatus || 200,
          },
        });
        await tx.page.update({
          where: { id: resolvedPageId },
          data: {
            lastCrawledAt: new Date(),
            lastCrawlStatus: pageCrawlStatus,
            lastSha256: previousSnapshot.sha256Hash, // PRESERVE BASELINE
            suppressedSha256: sha256Hash, // STORE SUPPRESSED MEMO
          },
        });
        await tx.domain.update({
          where: { id: domainId },
          data: {
            lastCrawledAt: new Date(),
            crawlStatus: "active",
            lastError: null,
          },
        });
        if (tx.crawlMetric) {
          await tx.crawlMetric
            .create({
              data: {
                domainId,
                pageId: resolvedPageId,
                httpStatus: httpStatus || 200,
                hasChange: false,
                screenshotCaptured: Boolean(screenshotUrl),
                durationMs: typeof durationMs === "number" ? durationMs : null,
                isBaseline: false,
              },
            })
            .catch(() => {});
        }
        return snap;
      });

      return NextResponse.json({
        success: true,
        isSuppressedAiNoise: true,
        snapshotId: snapshot.id,
      });
    }

    // Meaningful change check
    const isMeaningful =
      Boolean(hasMeaningfulChange) &&
      previousSnapshot?.sha256Hash !== sha256Hash;

    const changeTitle =
      aiOutput?.title || `${canonicalDomain} updated ${pageType} section`;
    const changeCategory =
      aiOutput?.type || (pageType === "pricing" ? "pricing" : "product");
    const changeImpact =
      aiOutput?.impact || (diff?.isHighIntent ? "high" : "medium");
    const relevanceScore = parseScore(
      aiOutput?.relevanceScore,
      diff?.isHighIntent ? 85 : 60,
    );
    const relevanceReason = aiOutput?.relevanceReason || null;
    const isSilent = relevanceScore < 70;

    // Item 5: Atomic transaction wrapping snapshot, page/domain updates, change creation & user analyses
    const { currentSnapshot, createdChange, activeTrackers } = await executeTx(
      async (tx) => {
        const currentSnapshot = await tx.snapshot.create({
          data: {
            pageId: resolvedPageId,
            sha256Hash,
            extractedText: extractedText || "",
            screenshotUrl: screenshotUrl || null,
            httpStatus: httpStatus || 200,
          },
        });

        await tx.page.update({
          where: { id: resolvedPageId },
          data: {
            lastCrawledAt: new Date(),
            lastCrawlStatus: pageCrawlStatus,
            lastSha256: sha256Hash,
            suppressedSha256: null,
            renderPipeline: renderPipeline || existingPage?.renderPipeline || "fetch",
          },
        });

        await tx.domain.update({
          where: { id: domainId },
          data: {
            lastCrawledAt: new Date(),
            crawlStatus: "active",
            lastError: null,
          },
        });

        let createdChange = null;
        let activeTrackers: any[] = [];

        if (isMeaningful) {
          createdChange = await tx.change.create({
            data: {
              domainId,
              pageId: resolvedPageId,
              previousSnapshotId: previousSnapshot.id,
              currentSnapshotId: currentSnapshot.id,
              title: changeTitle,
              category: changeCategory,
              impact: changeImpact,
              diffSummary:
                aiOutput?.aiExplanation ||
                `Detected content modifications on ${pageType}.`,
              addedLines: diff?.addedLines || [],
              removedLines: diff?.removedLines || [],
              isSilent,
              relevanceScore,
              relevanceReason,
            },
          });

          activeTrackers = await tx.trackedPage.findMany({
            where: {
              pageId: resolvedPageId,
              trackedDomain: { removedAt: null },
            },
            include: {
              domain: true,
              user: true,
              trackedDomain: true,
            },
          });

          if (aiOutput) {
            for (const tracker of activeTrackers) {
              await tx.userAnalysis.upsert({
                where: {
                  userId_changeId: {
                    userId: tracker.userId,
                    changeId: createdChange.id,
                  },
                },
                update: {},
                create: {
                  userId: tracker.userId,
                  changeId: createdChange.id,
                  threatScore: parseScore(aiOutput.threatScore, 70),
                  motiveDecoded: aiOutput.motiveDecoded || null,
                  salesCounterScript: aiOutput.salesCounterScript || null,
                  counterMove: aiOutput.counterMove || null,
                  aiExplanation: aiOutput.aiExplanation || null,
                  whyItMatters: aiOutput.whyItMatters || null,
                  recommendedAction: aiOutput.recommendedAction || null,
                },
              });
            }
          }
        }

        // Telemetry metric (Item 21)
        if (tx.crawlMetric) {
          await tx.crawlMetric
            .create({
              data: {
                domainId,
                pageId: resolvedPageId,
                httpStatus: httpStatus || 200,
                hasChange: Boolean(createdChange),
                screenshotCaptured: Boolean(screenshotUrl),
                durationMs: typeof durationMs === "number" ? durationMs : null,
                isBaseline: false,
              },
            })
            .catch(() => {});
        }

        return { currentSnapshot, createdChange, activeTrackers };
      },
    );

    // Dispatch alerts asynchronously in the background using Next.js 15 after()
    // This returns HTTP 200 to the crawler immediately (<300ms) and prevents 504 timeouts on Vercel Hobby
    if (createdChange && activeTrackers.length > 0) {
      runBackground(async () => {
        const appBaseUrl =
          process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com";
        const changeUrl = `${appBaseUrl}/app/changes/${createdChange.id}`;

        for (const tracker of activeTrackers) {
          const trackerThreshold =
            tracker.trackedDomain?.relevanceThreshold ??
            tracker.relevanceThreshold ??
            70;
          const qualifiesForAlert =
            !isSilent && relevanceScore >= trackerThreshold;

          if (!qualifiesForAlert) {
            console.log(
              `[Crawler Callback] Change quietly stored in Vault for user ${tracker.userId} (score: ${relevanceScore}, threshold: ${trackerThreshold}, isSilent: ${isSilent}). Notifications suppressed.`,
            );
            continue;
          }

          // Email Alert dispatch
          if (tracker.user?.emailAlertsEnabled && tracker.user?.email) {
            await sendHighImpactAlertEmail({
              to: tracker.user.email,
              competitorName: tracker.domain?.name || canonicalDomain,
              competitorDomain:
                tracker.domain?.canonicalDomain || canonicalDomain,
              changeTitle: createdChange.title,
              changeType: createdChange.category,
              impact: createdChange.impact,
              threatScore: aiOutput?.threatScore,
              motiveDecoded: aiOutput?.motiveDecoded,
              salesCounterScript: aiOutput?.salesCounterScript,
              aiExplanation: aiOutput?.aiExplanation,
              whyItMatters: aiOutput?.whyItMatters,
              recommendedAction: aiOutput?.recommendedAction,
              changeUrl,
            }).catch((err) => console.warn("[Email Alert Error]:", err));
          }

          // Outgoing Slack / Discord Webhook dispatch
          if (tracker.user?.webhookUrl) {
            await dispatchWebhookAlert(tracker.user.webhookUrl, {
              competitorName: tracker.domain?.name || canonicalDomain,
              domain: tracker.domain?.canonicalDomain || canonicalDomain,
              changeTitle: createdChange.title,
              changeType: createdChange.category,
              impact: createdChange.impact,
              threatScore: aiOutput?.threatScore,
              motiveDecoded: aiOutput?.motiveDecoded,
              salesCounterScript: aiOutput?.salesCounterScript,
              counterMove: aiOutput?.counterMove,
              aiExplanation: aiOutput?.aiExplanation,
              whyItMatters: aiOutput?.whyItMatters,
              recommendedAction: aiOutput?.recommendedAction,
              changeUrl,
            }).catch((err) => console.warn("[Webhook Alert Error]:", err));
          }
        }
      });
    }

    return NextResponse.json({ success: true, snapshotId: currentSnapshot.id });
  } catch (error: any) {
    console.error("[API crawler/callback] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process crawler callback" },
      { status: 500 },
    );
  }
}
