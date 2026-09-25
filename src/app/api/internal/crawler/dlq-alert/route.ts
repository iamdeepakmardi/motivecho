import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const expectedSecret = process.env.INTERNAL_API_SECRET;

  if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const { source, timestamp, ...details } = body;

    console.warn(`[Crawler DLQ Alert] Dead-letter queue alert received:`, {
      source: source || "dlq-drain",
      timestamp: timestamp || new Date().toISOString(),
      ...details,
    });

    Sentry.captureMessage(
      `[Crawler DLQ Alert] Jobs in crawler dead-letter queue require attention (${source || "dlq-drain"})`,
      "warning",
    );

    return NextResponse.json({
      status: "received",
      timestamp: timestamp || new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("[Crawler DLQ Alert] Failed to process alert:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
