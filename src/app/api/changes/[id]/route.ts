import { NextResponse } from "next/server";
import { getChangeById, markChangeReviewed } from "@/lib/services/changes";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const change = await getChangeById(id);
  if (!change) {
    return NextResponse.json(
      { success: false, error: "Change not found" },
      { status: 404 },
    );
  }
  return NextResponse.json({ success: true, data: change });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  await markChangeReviewed(id);
  return NextResponse.json({
    success: true,
    message: "Change marked as reviewed",
  });
}
