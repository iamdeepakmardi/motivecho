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
        "Updated Enterprise Checkout Pricing & Volume Tier Add-ons",
      changeType: "pricing",
      impact: "high",
      threatScore: 88,
      motiveDecoded:
        "Reacting to self-serve churn in mid-market accounts by unbundling premium fraud detection & dedicated support into separate line-item fees.",
      salesCounterScript:
        'When prospect brings up Stripe\'s lower entry rate: "Notice that their base rate excludes custom routing and 24/7 phone support. We provide full compliance, dedicated SLA, and zero surcharge fees out of the box."',
      counterMove:
        "Equip sales engineering with transparent TCO comparison table showing hidden add-on costs.",
      aiExplanation:
        "Stripe restructured their enterprise processing fees and added new line items for premium fraud prevention tools.",
      whyItMatters:
        "Provides an immediate opening to position against hidden fees on your upcoming renewal calls.",
      recommendedAction:
        "Distribute updated sales battlecard to SDRs handling Stripe comparisons.",
      changeUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com"}/app/overview`,
      battlecardUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com"}/battlecards/demo-stripe-pricing`,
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
