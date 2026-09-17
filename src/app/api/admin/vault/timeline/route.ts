import { NextResponse } from "next/server";
import { getGlobalRecentChanges } from "@/lib/services/vault";
import { requireAdmin } from "@/lib/auth/server";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    const { searchParams } = new URL(request.url);
    const limit = Math.min(
      parseInt(searchParams.get("limit") || "50", 10),
      200,
    );
    const impact = (searchParams.get("impact") || "all") as
      | "high"
      | "medium"
      | "low"
      | "all";
    const category = searchParams.get("category") || undefined;
    const search = searchParams.get("search") || undefined;

    const result = await getGlobalRecentChanges({
      limit,
      impact: impact === "all" ? "all" : impact,
      changeType: category && category !== "all" ? category : undefined,
      search: search || undefined,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (err: any) {
    if (err?.status === 401 || err?.message?.includes("Unauthorized")) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }
    console.error("[/api/admin/vault/timeline] Error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load intelligence stream" },
      { status: 500 },
    );
  }
}
