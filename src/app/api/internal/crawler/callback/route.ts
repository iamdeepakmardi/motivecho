import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendHighImpactAlertEmail } from "@/lib/services/email";
import { dispatchWebhookAlert } from "@/lib/services/webhooks";

export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const expectedSecret = process.env.INTERNAL_API_SECRET;

  if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
      diff,
      aiOutput,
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

    // Resolve or confirm Page ID
    let resolvedPageId = pageId;
    if (!resolvedPageId) {
      const fetchedDomain = await prisma.domain.findUnique({
        where: { id: domainId },
        select: { canonicalDomain: true },
      });
      if (!fetchedDomain) {
        return NextResponse.json({ error: "Domain not found" }, { status: 404 });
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

      const page = await prisma.page.findUnique({
        where: { domainId_url: { domainId, url } },
      });
      if (page) resolvedPageId = page.id;
    }

    if (!resolvedPageId) {
      const newPage = await prisma.page.create({
        data: {
          domainId,
          url,
          pageType,
        },
      });
      resolvedPageId = newPage.id;
    }

    // Fetch previous snapshot to link change
    const previousSnapshot = await prisma.snapshot.findFirst({
      where: { pageId: resolvedPageId },
      orderBy: { createdAt: "desc" },
    });

    // 1. Create Snapshot
    const currentSnapshot = await prisma.snapshot.create({
      data: {
        pageId: resolvedPageId,
        sha256Hash,
        extractedText: extractedText || "",
        screenshotUrl: screenshotUrl || null,
        httpStatus: httpStatus || 200,
      },
    });

    // 2. Update Page & Domain status with accurate HTTP status mapping
    const isHttpStatusSuccess =
      typeof httpStatus === "number" && httpStatus >= 200 && httpStatus < 400;
    const pageCrawlStatus = isHttpStatusSuccess
      ? "success"
      : httpStatus === 404
        ? "not_found"
        : httpStatus === 401 || httpStatus === 403
          ? "auth_required"
          : "crawl_failed";

    await prisma.page.update({
      where: { id: resolvedPageId },
      data: {
        lastCrawledAt: new Date(),
        lastCrawlStatus: pageCrawlStatus,
        lastSha256: sha256Hash,
      },
    });

    await prisma.domain.update({
      where: { id: domainId },
      data: {
        lastCrawledAt: new Date(),
        crawlStatus: "active",
        lastError: isHttpStatusSuccess
          ? null
          : `HTTP ${httpStatus} encountered on ${url}`,
      },
    });

    // If page returned HTTP error (404, 401, 403, 500+), do not trigger change alerts or AI analyses
    if (!isHttpStatusSuccess) {
      console.warn(
        `[Crawler Callback] Non-success HTTP status ${httpStatus} for page ${resolvedPageId} (${url}). Change generation suppressed.`,
      );
      return NextResponse.json({
        success: true,
        httpStatus,
        lastCrawlStatus: pageCrawlStatus,
        snapshotId: currentSnapshot.id,
      });
    }

    // Part 3: First crawl is strictly a BASELINE capture.
    // A first crawl has no prior snapshot to compare against — it is a baseline,
    // not a change, and must NEVER generate a change record, alert, or AI analysis.
    if (!previousSnapshot) {
      console.log(
        `[Crawler Callback] Baseline captured for page ${resolvedPageId} (${url}). No change recorded.`,
      );
      return NextResponse.json({
        success: true,
        isBaseline: true,
        snapshotId: currentSnapshot.id,
      });
    }

    // Part 1.3: Visual confirmation gate
    // If a visual diff was evaluated and found to be visually near-identical (<0.8%),
    // suppress the change from becoming a user-facing record, while preserving the snapshot in Vault.
    const visualGatePasses =
      !body.visualDiff || body.visualDiff.isVisuallyChanged;
    if (!visualGatePasses) {
      console.log(
        `[Crawler Callback] Change suppressed by visual confirmation gate for ${url} (delta: ${body.visualDiff?.visualDiffPercentage}%). Snapshot recorded in Vault.`,
      );
      return NextResponse.json({
        success: true,
        isSuppressedVisualDiff: true,
        snapshotId: currentSnapshot.id,
      });
    }

    // AI noise filter gate: If Gemini evaluated the change and deemed it ephemeral/noise, suppress change
    if (aiOutput && aiOutput.isMeaningfulChange === false) {
      console.log(
        `[Crawler Callback] Change rejected as noise by AI filter for ${url}. Snapshot preserved in Vault.`,
      );
      return NextResponse.json({
        success: true,
        isSuppressedAiNoise: true,
        snapshotId: currentSnapshot.id,
      });
    }

    // 3. Record Change if meaningful diff detected
    if (
      hasMeaningfulChange &&
      previousSnapshot?.sha256Hash !== currentSnapshot.sha256Hash
    ) {
      const changeTitle =
        aiOutput?.title || `${canonicalDomain} updated ${pageType} section`;
      const changeCategory =
        aiOutput?.type || (pageType === "pricing" ? "pricing" : "product");
      const changeImpact =
        aiOutput?.impact || (diff?.isHighIntent ? "high" : "medium");

      const relevanceScore =
        aiOutput?.relevanceScore ?? (diff?.isHighIntent ? 85 : 60);
      const relevanceReason = aiOutput?.relevanceReason || null;
      const isSilent = relevanceScore < 70;

      const createdChange = await prisma.change.create({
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

      // 4. Find all active tracking users for this domain
      const activeTrackers = await prisma.trackedDomain.findMany({
        where: { domainId, removedAt: null },
        include: {
          domain: true,
          user: true,
        },
      });

      const appBaseUrl =
        process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com";
      const changeUrl = `${appBaseUrl}/app/changes/${createdChange.id}`;

      for (const tracker of activeTrackers) {
        // Save UserAnalysis
        if (aiOutput) {
          await prisma.userAnalysis.upsert({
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
              threatScore: aiOutput.threatScore || 70,
              motiveDecoded: aiOutput.motiveDecoded || null,
              salesCounterScript: aiOutput.salesCounterScript || null,
              counterMove: aiOutput.counterMove || null,
              aiExplanation: aiOutput.aiExplanation || null,
              whyItMatters: aiOutput.whyItMatters || null,
              recommendedAction: aiOutput.recommendedAction || null,
            },
          });
        }

        // Dual-Path Alert Gating:
        // Non-matching or low-relevance changes stay silent in Vault (no email/Slack blast)
        const trackerThreshold = tracker.relevanceThreshold ?? 70;
        const qualifiesForAlert =
          !isSilent && relevanceScore >= trackerThreshold;

        if (!qualifiesForAlert) {
          console.log(
            `[Crawler Callback] Change quietly stored in Vault for user ${tracker.userId} (score: ${relevanceScore}, threshold: ${trackerThreshold}, isSilent: ${isSilent}). Notifications suppressed.`,
          );
          continue;
        }

        // Email Alert dispatch
        if (tracker.user.emailAlertsEnabled && tracker.user.email) {
          await sendHighImpactAlertEmail({
            to: tracker.user.email,
            competitorName: tracker.domain.name,
            competitorDomain: tracker.domain.canonicalDomain,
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
        if (tracker.user.webhookUrl) {
          await dispatchWebhookAlert(tracker.user.webhookUrl, {
            competitorName: tracker.domain.name,
            domain: tracker.domain.canonicalDomain,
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
