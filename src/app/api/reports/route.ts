import { NextResponse } from "next/server";
import { getReports, createReport } from "@/lib/services/reports";

export async function GET() {
  try {
    const reports = await getReports();
    return NextResponse.json({ success: true, data: reports });
  } catch (error) {
    console.error("GET /api/reports error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch reports" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const period = body.period === "monthly" ? "monthly" : "weekly";
    const newReport = await createReport(period);
    return NextResponse.json(
      { success: true, data: newReport },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/reports error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to generate report" },
      { status: 500 },
    );
  }
}
