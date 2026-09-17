import { NextResponse } from "next/server";
import { getReports, createReport } from "@/lib/services/reports";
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
    const reports = await getReports(orgId);
    return NextResponse.json({ success: true, data: reports });
  } catch (error) {
    return internalErrorResponse(error, "Failed to fetch reports");
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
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
    return internalErrorResponse(error, "Failed to generate report");
  }
}
