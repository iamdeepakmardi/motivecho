import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { getChangeById } from "@/lib/services/changes";
import { getCompetitorById } from "@/lib/services/competitors";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { sendSlackWebhook } from "@/lib/services/webhooks/dispatcher";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { id } = await params;
    const change = await getChangeById(id, session.user.orgId);
    if (!change) {
      return NextResponse.json(
        { success: false, error: "Change not found" },
        { status: 404 },
      );
    }

    const competitor = await getCompetitorById(change.competitorId, session.user.orgId);
    const compName = competitor?.name || "Competitor";
    const compDomain = competitor?.domain || "example.com";

    // Find Slack webhook URL from notification settings
    let slackUrl = "";
    if (db) {
      try {
        const settings = await db.query.userNotificationSettings.findFirst({
          where: eq(schema.userNotificationSettings.userId, session.user.id),
        });
        slackUrl = settings?.slackWebhookUrl || "";
      } catch (dbErr) {
        console.warn("[Dispatch Slack] DB settings query notice:", dbErr);
      }
    }

    if (!slackUrl) {
      return NextResponse.json(
        {
          success: false,
          error:
            "No Slack Webhook configured. Please add your Incoming Webhook URL in Workspace Settings -> Integrations first.",
        },
        { status: 400 },
      );
    }

    const changeUrl = `${process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com"}/app/changes/${change.id}`;
    const battlecardUrl = `${process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com"}/battlecards/${change.id}`;

    const delivered = await sendSlackWebhook(slackUrl, {
      competitorName: compName,
      domain: compDomain,
      changeTitle: change.title,
      changeType: change.type,
      impact: change.impact,
      threatScore: change.threatScore ?? (change.impact === "high" ? 85 : 60),
      motiveDecoded: change.motiveDecoded,
      salesCounterScript: change.salesCounterScript,
      counterMove: change.counterMove,
      aiExplanation: change.aiExplanation,
      whyItMatters: change.whyItMatters,
      recommendedAction: change.recommendedAction,
      changeUrl,
      battlecardUrl,
    });

    if (!delivered) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Slack rejected the webhook payload. Please check that the Incoming Webhook URL is valid and active.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Battlecard dispatched to Slack channel successfully!",
    });
  } catch (err: any) {
    console.error("[Dispatch Slack API] Error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to dispatch to Slack" },
      { status: 500 },
    );
  }
}
