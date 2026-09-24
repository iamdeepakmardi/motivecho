import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { dispatchWebhookAlert } from "@/lib/services/webhooks";

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { webhookUrl, emailAlertsEnabled, testOnly } = body;

    if (testOnly) {
      if (!webhookUrl) {
        return NextResponse.json(
          { error: "Please provide a webhook URL to test" },
          { status: 400 },
        );
      }

      const delivered = await dispatchWebhookAlert(webhookUrl, {
        competitorName: "Acme Analytics",
        domain: "acme.com",
        changeTitle: "Introduced Enterprise Tier & Raised Starter Price by 20%",
        changeType: "pricing",
        impact: "high",
        threatScore: 88,
        motiveDecoded:
          "Targeting upmarket enterprise contracts after reaching saturation in SMB market.",
        salesCounterScript:
          "When prospects bring up Acme's new pricing: 'Notice Acme moved key features to Enterprise. With Motivecho, you get transparent, predictable pricing.'",
        whyItMatters: "Direct attack on your mid-market customer base.",
        recommendedAction: "Equip sales reps with pricing battlecard.",
        changeUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com"}/app/overview`,
      });

      if (!delivered) {
        return NextResponse.json(
          {
            error:
              "Failed to deliver webhook. Please check the URL format (must be Discord or Slack).",
          },
          { status: 400 },
        );
      }

      return NextResponse.json({
        success: true,
        message: "Test alert delivered successfully!",
      });
    }

    // Save preferences
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        webhookUrl: webhookUrl || null,
        emailAlertsEnabled:
          typeof emailAlertsEnabled === "boolean" ? emailAlertsEnabled : true,
      },
    });

    return NextResponse.json({ success: true, user: updated });
  } catch (error: any) {
    console.error("[API settings/webhook] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update notification settings" },
      { status: 500 },
    );
  }
}
