import { NextResponse } from "next/server";
import { getMonitoringJobs, toggleJobStatus } from "@/lib/services/monitoring";
import { getServerSession } from "@/lib/auth/server";
import { handleAuthError } from "@/lib/api/errors";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const jobs = await getMonitoringJobs(session.user.orgId);
    return NextResponse.json({ success: true, data: jobs });
  } catch (error) {
    const authError = handleAuthError(error);
    if (authError) return authError;
    console.error("GET /api/monitoring error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch monitoring jobs" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (session.user.role === "viewer") {
      return NextResponse.json(
        { success: false, error: "Read-only access" },
        { status: 403 },
      );
    }

    const { competitorId } = await request.json();
    if (!competitorId) {
      return NextResponse.json(
        { success: false, error: "competitorId required" },
        { status: 400 },
      );
    }

    const updated = await toggleJobStatus(competitorId, session.user.orgId);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Monitoring job not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    const authError = handleAuthError(error);
    if (authError) return authError;
    console.error("PATCH /api/monitoring error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to toggle monitoring status" },
      { status: 500 },
    );
  }
}
