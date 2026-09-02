import { NextResponse } from "next/server";
import { getReports, createReport } from "@/lib/services/reports";
import { getServerSession } from "@/lib/auth/server";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const orgId = session.user.orgId;
    const reports = await getReports(orgId);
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
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const orgId = session.user.orgId;
    const body = await request.json().catch(() => ({}));
    const period = body.period === "monthly" ? "monthly" : "weekly";
    const newReport = await createReport(period, orgId);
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
