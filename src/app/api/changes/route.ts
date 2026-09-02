import { NextResponse } from "next/server";
import { getChanges } from "@/lib/services/changes";
import { markChangeReviewed } from "@/lib/services/changes";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const competitorId = searchParams.get("competitorId") || undefined;
    const impact =
      (searchParams.get("impact") as "low" | "medium" | "high") || undefined;
    const type = searchParams.get("type") || undefined;
    const reviewed =
      searchParams.get("reviewed") !== null
        ? searchParams.get("reviewed") === "true"
        : undefined;
    const limit = parseInt(searchParams.get("limit") || "100", 10);
    const offset = parseInt(searchParams.get("offset") || "0", 10);

    const changes = await getChanges({
      competitorId,
      impact,
      type,
      reviewed,
      limit,
      offset,
    });
    return NextResponse.json({ success: true, data: changes });
  } catch (error) {
    console.error("GET /api/changes error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch changes" },
      { status: 500 },
    );
  }
}
