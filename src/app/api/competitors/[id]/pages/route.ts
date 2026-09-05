import { NextRequest, NextResponse } from "next/server";
import { validateCompetitorUrl } from "@/lib/utils/url-validator";
import { runCompetitorCrawl } from "@/lib/services/crawler/engine";
import { getCompetitorById } from "@/lib/services/competitors";
import { getServerSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { CompetitorPage } from "@/lib/mock-data/types";
import { safeIsoStringOrNull } from "@/lib/utils";
import { recordAuditLog } from "@/lib/services/audit";

export async function GET(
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

    const { id: competitorId } = await params;

    const comp = await getCompetitorById(competitorId, session.user.orgId);
    if (!comp) {
      return NextResponse.json(
        { success: false, error: "Competitor not found" },
        { status: 404 },
      );
    }

    if (db) {
      try {
        const records = await db.query.competitorPages.findMany({
          where: eq(schema.competitorPages.competitorId, competitorId),
        });
        if (records && records.length > 0) {
          const pages: CompetitorPage[] = records.map((r) => ({
            id: r.id,
            competitorId: r.competitorId,
            url: r.url,
            path: r.path,
            pageType: r.pageType as CompetitorPage["pageType"],
            status: r.status as CompetitorPage["status"],
            lastHash: r.lastSnapshotHash || undefined,
            lastScreenshotUrl: r.lastScreenshotUrl || undefined,
            lastCrawledAt: safeIsoStringOrNull(r.lastCrawledAt) || undefined,
            discoveredVia: r.discoveredVia as CompetitorPage["discoveredVia"],
          }));
          return NextResponse.json({ success: true, data: pages });
        }
      } catch (err) {
        console.warn("DB query for pages failed, using memory fallback:", err);
      }
    }

    return NextResponse.json({ success: true, data: [] });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch pages";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}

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
        {
          success: false,
          error: "Read-only access: viewers cannot add competitor pages",
        },
        { status: 403 },
      );
    }

    const { id: competitorId } = await params;
    const comp = await getCompetitorById(competitorId, session.user.orgId);
    if (!comp) {
      return NextResponse.json(
        { success: false, error: "Competitor not found" },
        { status: 404 },
      );
    }

    const body = await request.json().catch(() => ({}));
    const { inputUrl } = body;
    const domain = comp.domain;
    const name = comp.name;

    if (!domain) {
      return NextResponse.json(
        { success: false, error: "Competitor domain is required" },
        { status: 400 },
      );
    }

    // 2. Validate that inputUrl strictly matches the competitor's domain and is safe from SSRF
    const validation = validateCompetitorUrl(inputUrl, domain);
    if (!validation.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: validation.errorMessage || `URL must belong to ${domain}`,
        },
        { status: 400 },
      );
    }

    const cleanPathSlug =
      validation.normalizedPath === "/" || !validation.normalizedPath
        ? "root"
        : validation.normalizedPath.replace(/^\//, "").replace(/[^a-zA-Z0-9]/g, "_") || "root";
    const pageId = `page-${competitorId}-${cleanPathSlug}`;

    // 3. Execute initial baseline crawl to capture HTML & WebP screenshot in Supabase Storage
    const crawlResult = await runCompetitorCrawl({
      competitorId,
      pageId,
      competitorName: name,
      domain,
      url: validation.normalizedUrl,
      path: validation.normalizedPath,
      pageType: validation.pageType,
      forceScreenshot: true,
    });

    const newPage: CompetitorPage = {
      id: pageId,
      competitorId,
      url: validation.normalizedUrl,
      path: validation.normalizedPath,
      pageType: validation.pageType,
      status: "active",
      lastHash: crawlResult.sha256Hash,
      lastScreenshotUrl: crawlResult.screenshotUrl,
      lastCrawledAt: new Date().toISOString(),
      discoveredVia: body.discoveredVia || "manual",
    };

    // 4. Save to Database if active
    if (db) {
      try {
        await db
          .insert(schema.competitorPages)
          .values({
            id: newPage.id,
            competitorId: newPage.competitorId,
            url: newPage.url,
            path: newPage.path,
            pageType: newPage.pageType,
            status: newPage.status,
            lastSnapshotHash: newPage.lastHash,
            lastScreenshotUrl: newPage.lastScreenshotUrl,
            discoveredVia: newPage.discoveredVia,
            lastCrawledAt: new Date(),
          })
          .onConflictDoUpdate({
            target: schema.competitorPages.id,
            set: {
              url: newPage.url,
              path: newPage.path,
              lastSnapshotHash: newPage.lastHash,
              lastScreenshotUrl: newPage.lastScreenshotUrl,
              lastCrawledAt: new Date(),
            },
          });
      } catch (dbErr) {
        console.warn("DB insert page failed:", dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        page: newPage,
        crawlResult,
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to add competitor page";
    console.error("POST /api/competitors/[id]/pages error:", error);
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 },
    );
  }
}

export async function DELETE(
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
        {
          success: false,
          error: "Read-only access: viewers cannot delete competitor pages",
        },
        { status: 403 },
      );
    }

    const { id: competitorId } = await params;
    const { searchParams } = new URL(request.url);
    const pageId = searchParams.get("pageId");

    if (!pageId) {
      return NextResponse.json(
        { success: false, error: "pageId parameter missing" },
        { status: 400 },
      );
    }

    // IDOR Protection: Verify competitor belongs to current user's workspace
    const comp = await getCompetitorById(competitorId, session.user.orgId);
    if (!comp) {
      return NextResponse.json(
        { success: false, error: "Competitor not found in your workspace" },
        { status: 404 },
      );
    }

    if (db) {
      try {
        await db
          .delete(schema.competitorPages)
          .where(
            and(
              eq(schema.competitorPages.id, pageId),
              eq(schema.competitorPages.competitorId, competitorId),
            ),
          );
      } catch (err) {
        console.warn("DB delete page failed:", err);
      }
    }

    await recordAuditLog({
      orgId: session.user.orgId,
      userId: session.user.id,
      actorEmail: session.user.email,
      action: "page.deleted",
      targetType: "page",
      targetId: pageId,
      details: { competitorId, competitorName: comp.name },
    });

    return NextResponse.json({ success: true, message: "Page removed" });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to delete page";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
