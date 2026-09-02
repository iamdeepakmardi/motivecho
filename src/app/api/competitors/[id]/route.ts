import { NextResponse } from "next/server";
import {
  getCompetitorById,
  deleteCompetitor,
  toggleCompetitorMonitoring,
} from "@/lib/services/competitors";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const competitor = await getCompetitorById(id);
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
  const { id } = await params;
  await deleteCompetitor(id);
  return NextResponse.json({ success: true, message: "Competitor deleted" });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const updated = await toggleCompetitorMonitoring(id);
  if (!updated) {
    return NextResponse.json(
      { success: false, error: "Competitor not found" },
      { status: 404 },
    );
  }
  return NextResponse.json({ success: true, data: updated });
}
