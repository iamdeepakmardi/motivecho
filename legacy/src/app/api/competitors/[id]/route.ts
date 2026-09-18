import { NextResponse } from "next/server";
import {
  getCompetitorById,
  deleteCompetitor,
  toggleCompetitorMonitoring,
} from "@/lib/services/competitors";
import { getServerSession } from "@/lib/auth/server";
import { recordAuditLog } from "@/lib/services/audit";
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
    const orgId = session.user.orgId;
    const competitor = await getCompetitorById(id, orgId);
    if (!competitor) {
      return NextResponse.json(
        { success: false, error: "Competitor not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: competitor });
  } catch (error) {
    return internalErrorResponse(error, "Failed to fetch competitor details");
  }
}

export async function DELETE(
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
        {
          success: false,
          error: "Read-only access: viewers cannot delete competitors",
        },
        { status: 403 },
      );
    }

    const { id } = await params;
    const orgId = session.user.orgId;
    const competitor = await getCompetitorById(id, orgId);
    if (!competitor) {
      return NextResponse.json(
        { success: false, error: "Competitor not found" },
        { status: 404 },
      );
    }

    await deleteCompetitor(id, orgId);

    await recordAuditLog({
      orgId,
      userId: session.user.id,
      actorEmail: session.user.email,
      action: "competitor.deleted",
      targetType: "competitor",
      targetId: id,
      details: { name: competitor.name, domain: competitor.domain },
    });

    return NextResponse.json({ success: true, message: "Competitor deleted" });
  } catch (error) {
    return internalErrorResponse(error, "Failed to delete competitor");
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
        {
          success: false,
          error: "Read-only access: viewers cannot modify competitors",
        },
        { status: 403 },
      );
    }

    const { id } = await params;
    const orgId = session.user.orgId;
    const updated = await toggleCompetitorMonitoring(id, orgId);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Competitor not found" },
        { status: 404 },
      );
    }

    await recordAuditLog({
      orgId,
      userId: session.user.id,
      actorEmail: session.user.email,
      action: "competitor.monitoring_toggled",
      targetType: "competitor",
      targetId: id,
      details: { status: updated.status },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return internalErrorResponse(error, "Failed to update competitor");
  }
}
