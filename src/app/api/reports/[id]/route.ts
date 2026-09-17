import { NextResponse } from "next/server";
import { getReportById } from "@/lib/services/reports";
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
    const report = await getReportById(id, session.user.orgId);
    if (!report) {
      return NextResponse.json(
        { success: false, error: "Report not found" },
        { status: 404 },
      );
    }
    return NextResponse.json({ success: true, data: report });
  } catch (error) {
    return internalErrorResponse(error, "Failed to fetch report");
  }
}
