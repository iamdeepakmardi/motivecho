import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import {
  sendSlackWebhook,
  sendDiscordWebhook,
} from "@/lib/services/webhooks/dispatcher";

export async function POST(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = await request.json().catch(() => ({}));
    const { type, url } = body;

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { success: false, error: "Webhook URL is required" },
        { status: 400 },
      );
    }

    const testPayload = {
      competitorName: "Stripe",
      domain: "stripe.com",
      changeTitle:
        "Live Webhook Test: Intelligence Alert Delivered Successfully",
      changeType: "pricing",
      impact: "high",
      aiExplanation:
        "This is an automated test broadcast from your Competitor Radar notification settings.",
      whyItMatters:
        "Verifies that your incoming webhook pipeline is active and formatted correctly.",
      recommendedAction:
        "No action required. Your alerts are ready to stream live.",
      changeUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://competitorradar.io"}/app/overview`,
    };

    let delivered = false;
    if (type === "slack") {
      delivered = await sendSlackWebhook(url, testPayload);
    } else if (type === "discord") {
      delivered = await sendDiscordWebhook(url, testPayload);
    } else {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid webhook type (must be 'slack' or 'discord')",
        },
        { status: 400 },
      );
    }

    if (!delivered) {
      return NextResponse.json(
        {
          success: false,
          error: `Failed to deliver test payload to ${type}. Please verify the URL.`,
        },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      message: `Test alert successfully delivered to ${type}!`,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to test webhook";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
