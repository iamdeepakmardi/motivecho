import { NextResponse } from "next/server";
import { getReportById } from "@/lib/services/reports";
import { getServerSession } from "@/lib/auth/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(request);
  if (!session) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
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
}
