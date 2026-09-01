import { NextResponse } from "next/server";
import { triggerImmediateScan } from "@/lib/services/monitoring";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const result = await triggerImmediateScan(id);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("POST /api/competitors/[id]/scan error:", error);
    return NextResponse.json({ success: false, error: "Failed to execute scan" }, { status: 500 });
  }
}
