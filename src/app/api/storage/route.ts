import { NextRequest, NextResponse } from "next/server";
import { storageService } from "@/lib/services/storage";
import { getServerSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

/** Extract competitorId from storage key: snapshots/{competitorId}/... or screenshots/{competitorId}/... */
function extractCompetitorIdFromKey(key: string): string | null {
  const match = key.match(/^(?:snapshots|screenshots)\/([^/]+)\//);
  return match?.[1] ?? null;
}

/** Extract reportId from storage key: reports/{reportId}.pdf or reports/{reportId}... */
function extractReportIdFromKey(key: string): string | null {
  const match = key.match(/^reports\/([^/.]+)/);
  return match?.[1] ?? null;
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const key = searchParams.get("key");

    if (!key) {
      return new NextResponse("Key parameter missing", { status: 400 });
    }

    // 1. Verify org ownership for snapshots and screenshots
    const competitorId = extractCompetitorIdFromKey(key);
    if (competitorId) {
      if (db) {
        const competitor = await db.query.competitors.findFirst({
          where: eq(schema.competitors.id, competitorId),
          columns: { orgId: true },
        });
        if (!competitor || competitor.orgId !== session.user.orgId) {
          return new NextResponse("Forbidden", { status: 403 });
        }
      } else {
        return new NextResponse("Forbidden", { status: 403 });
      }
    }

    // 2. Verify org ownership for generated reports (IDOR Protection)
    const reportId = extractReportIdFromKey(key);
    if (reportId) {
      if (db) {
        const report = await db.query.reports.findFirst({
          where: eq(schema.reports.id, reportId),
          columns: { orgId: true },
        });
        if (!report || report.orgId !== session.user.orgId) {
          return new NextResponse("Forbidden", { status: 403 });
        }
      } else {
        return new NextResponse("Forbidden", { status: 403 });
      }
    }

    // 3. Reject any storage key that does not belong to a recognized tenant-bound namespace
    if (!competitorId && !reportId) {
      return new NextResponse(
        "Forbidden: Access to storage namespace is denied",
        {
          status: 403,
        },
      );
    }

    const asset = await storageService.getAsset(key);
    if (!asset) {
      return new NextResponse("Asset not found", { status: 404 });
    }

    const buffer =
      typeof asset.content === "string"
        ? Buffer.from(asset.content, "utf8")
        : asset.content;
    const uint8Array = new Uint8Array(buffer);

    return new Response(uint8Array, {
      headers: {
        "Content-Type": asset.contentType,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    console.error("GET /api/storage error:", error);
    return new NextResponse("Failed to retrieve asset", { status: 500 });
  }
}
