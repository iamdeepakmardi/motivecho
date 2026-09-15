import { NextRequest, NextResponse } from "next/server";
import { captureAndStoreScreenshot } from "@/lib/services/crawler/screenshot";
import { getCompetitorById } from "@/lib/services/competitors";
import { getServerSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { enforceRateLimit } from "@/lib/security/rate-limiter";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { saveGlobalDomainPages } from "@/lib/services/vault";

export async function POST(
  request: NextRequest,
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

    if (session.user.role === "viewer") {
      return NextResponse.json(
        { success: false, error: "Read-only access" },
        { status: 403 },
      );
    }

    const rl = enforceRateLimit(request, {
      limit: 10,
      windowMs: 60 * 1000,
      keyPrefix: "screenshot",
      customKey: `screenshot:${session.user.orgId}`,
    });
    if (rl.limited && rl.response) return rl.response;

    const { id: competitorId } = await params;

    const competitor = await getCompetitorById(
      competitorId,
      session.user.orgId,
    );
    if (!competitor) {
      return NextResponse.json(
        { success: false, error: "Competitor not found" },
        { status: 404 },
      );
    }

    const body = await request.json();
    const { url, pageId } = body;

    if (!url) {
      return NextResponse.json(
        { success: false, error: "URL is required" },
        { status: 400 },
      );
    }

    const resolvedPageId = pageId || `page-${competitorId}-root`;

    const uploadResult = await captureAndStoreScreenshot({
      url,
      competitorId,
      pageId: resolvedPageId,
    });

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

    // Update Supabase PostgREST for edge persistence
    const supabase = getSupabaseAdmin();
    if (supabase && resolvedPageId) {
      try {
        await supabase
          .from("competitor_pages")
          .update({
            last_screenshot_url: uploadResult.url,
            last_crawled_at: new Date().toISOString(),
          })
          .eq("id", resolvedPageId);
      } catch (sbErr) {
        console.warn("[Screenshot API] Supabase update notice:", sbErr);
      }
    }

    // Persist captured screenshot into Global Radar Vault Data Moat
    try {
      await saveGlobalDomainPages(competitor.domain, [
        {
          url,
          path: "/",
          pageType: "homepage",
          discoveredVia: "manual",
          lastScreenshotUrl: uploadResult.url,
        },
      ]);
    } catch (vaultErr) {
      console.warn("[Screenshot API] Vault sync notice:", vaultErr);
    }

    return NextResponse.json({
      success: true,
      data: {
        screenshotUrl: uploadResult.url,
        key: uploadResult.key,
        capturedAt: new Date().toISOString(),
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to capture screenshot";
    console.error("POST /api/competitors/[id]/screenshot error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
