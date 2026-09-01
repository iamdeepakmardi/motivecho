import { NextResponse } from "next/server";
import { getChanges } from "@/lib/services/changes";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const competitorId = searchParams.get("competitorId") || undefined;
    const impact = (searchParams.get("impact") as "low" | "medium" | "high") || undefined;
    const type = searchParams.get("type") || undefined;

    const changes = await getChanges({ competitorId, impact, type });
    return NextResponse.json({ success: true, data: changes });
  } catch (error) {
    console.error("GET /api/changes error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch changes" }, { status: 500 });
  }
}
