import { NextRequest, NextResponse } from "next/server";
import { captureAndStoreScreenshot } from "@/lib/services/crawler/screenshot";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: competitorId } = await params;
    const body = await request.json();
    const { url, pageId } = body;

    if (!url) {
      return NextResponse.json(
        { success: false, error: "URL is required" },
        { status: 400 },
      );
    }

    const resolvedPageId = pageId || `page-${competitorId}-root`;

    // Capture real live screenshot and upload to Supabase Storage
    const uploadResult = await captureAndStoreScreenshot({
      url,
      competitorId,
      pageId: resolvedPageId,
    });

    // Update database if available
    if (db && resolvedPageId) {
      try {
        await db
          .update(schema.competitorPages)
          .set({
            lastScreenshotUrl: uploadResult.url,
            lastCrawledAt: new Date(),
          })
          .where(eq(schema.competitorPages.id, resolvedPageId));
      } catch (dbErr) {
        console.warn("[Screenshot API] DB update skipped:", dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        screenshotUrl: uploadResult.url,
        key: uploadResult.key,
        capturedAt: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error("POST /api/competitors/[id]/screenshot error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to capture screenshot",
      },
      { status: 500 },
    );
  }
}
