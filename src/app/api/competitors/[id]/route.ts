import { NextResponse } from "next/server";
import {
  getCompetitorById,
  deleteCompetitor,
  toggleCompetitorMonitoring,
} from "@/lib/services/competitors";
import { getServerSession } from "@/lib/auth/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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

  await deleteCompetitor(id, orgId);
  return NextResponse.json({ success: true, message: "Competitor deleted" });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(request);
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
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
  return NextResponse.json({ success: true, data: updated });
}
