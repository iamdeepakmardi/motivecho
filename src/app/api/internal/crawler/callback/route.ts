import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendHighImpactAlertEmail } from "@/lib/services/email";
import { dispatchWebhookAlert } from "@/lib/services/webhooks";

export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const expectedSecret = process.env.INTERNAL_API_SECRET;

  if (expectedSecret && authHeader !== `Bearer ${expectedSecret}`) {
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
      hasMeaningfulChange,
      diff,
      aiOutput,
    } = body;

    if (!domainId || !url || !sha256Hash) {
      return NextResponse.json(
        { error: "Missing required crawl callback fields" },
        { status: 400 },
      );
    }

    // Resolve or confirm Page ID
    let resolvedPageId = pageId;
    if (!resolvedPageId) {
      const page = await prisma.page.findUnique({
        where: { domainId_pageType: { domainId, pageType } },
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

    // 2. Update Page & Domain status
    await prisma.page.update({
      where: { id: resolvedPageId },
      data: {
        lastCrawledAt: new Date(),
        lastCrawlStatus: "success",
        lastSha256: sha256Hash,
      },
    });

    await prisma.domain.update({
      where: { id: domainId },
      data: {
        lastCrawledAt: new Date(),
        crawlStatus: "active",
        lastError: null,
      },
    });

    // 3. Record Change if meaningful diff detected
    if (hasMeaningfulChange && previousSnapshot) {
      const changeTitle =
        aiOutput?.title ||
        `${canonicalDomain} updated ${pageType} section`;
      const changeCategory = aiOutput?.type || (pageType === "pricing" ? "pricing" : "product");
      const changeImpact = aiOutput?.impact || (diff?.isHighIntent ? "high" : "medium");

      const createdChange = await prisma.change.create({
        data: {
          domainId,
          pageId: resolvedPageId,
          previousSnapshotId: previousSnapshot.id,
          currentSnapshotId: currentSnapshot.id,
          title: changeTitle,
          category: changeCategory,
          impact: changeImpact,
          diffSummary: aiOutput?.aiExplanation || `Detected content modifications on ${pageType}.`,
          addedLines: diff?.addedLines || [],
          removedLines: diff?.removedLines || [],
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

      const appBaseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com";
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
