import { NextResponse } from "next/server";
import { getChanges } from "@/lib/services/changes";
import { getServerSession } from "@/lib/auth/server";
import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const orgId = session.user.orgId;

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

    const changes = await getChanges(
      {
        competitorId,
        impact,
        type,
        reviewed,
        limit,
        offset,
      },
      orgId,
    );
    return NextResponse.json({ success: true, data: changes });
  } catch (error) {
    return internalErrorResponse(error, "Failed to fetch changes");
  }
}
