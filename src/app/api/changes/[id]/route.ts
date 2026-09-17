import { NextResponse } from "next/server";
import { getChangeById, markChangeReviewed } from "@/lib/services/changes";
import { getServerSession } from "@/lib/auth/server";
import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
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

    const { id } = await params;
    const change = await getChangeById(id, session.user.orgId);
    if (!change) {
      return NextResponse.json(
        { success: false, error: "Change not found" },
        { status: 404 },
      );
    }
    return NextResponse.json({ success: true, data: change });
  } catch (error) {
    return internalErrorResponse(error, "Failed to fetch change");
  }
}

export async function PATCH(
  request: Request,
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

    const { id } = await params;
    await markChangeReviewed(id, session.user.orgId);
    return NextResponse.json({
      success: true,
      message: "Change marked as reviewed",
    });
  } catch (error) {
    return internalErrorResponse(error, "Failed to update change");
  }
}
