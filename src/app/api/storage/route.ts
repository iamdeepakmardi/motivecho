import { NextRequest, NextResponse } from "next/server";
import { storageService } from "@/lib/services/storage";
import { getServerSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

/** Extract competitorId from storage key: snapshots/{competitorId}/... or screenshots/{competitorId}/... */
function extractCompetitorIdFromKey(key: string): string | null {
  const match = key.match(/^(?:snapshots|screenshots)\/([^/]+)\//);
  return match?.[1] ?? null;
}

export async function GET(request: NextRequest) {
  const session = await getServerSession(request);
  if (!session) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const key = searchParams.get("key");

  if (!key) {
    return new NextResponse("Key parameter missing", { status: 400 });
  }

  // Verify org ownership via competitorId embedded in storage key
  const competitorId = extractCompetitorIdFromKey(key);
  if (competitorId && db) {
    const competitor = await db.query.competitors.findFirst({
      where: eq(schema.competitors.id, competitorId),
      columns: { orgId: true },
    });
    if (!competitor || competitor.orgId !== session.user.orgId) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  } else if (competitorId) {
    return new NextResponse("Forbidden", { status: 403 });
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
}
