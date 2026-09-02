import { NextResponse } from "next/server";
import { getReportById } from "@/lib/services/reports";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const report = await getReportById(id);
  if (!report) {
    return NextResponse.json(
      { success: false, error: "Report not found" },
      { status: 404 },
    );
  }
  return NextResponse.json({ success: true, data: report });
}
