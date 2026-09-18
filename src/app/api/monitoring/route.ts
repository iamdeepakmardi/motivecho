import { NextResponse } from "next/server";
import {
  getMonitoringJobs,
  getCrawlerTelemetry,
  toggleJobStatus,
} from "@/lib/services/monitoring";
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

    const [jobs, telemetry] = await Promise.all([
      getMonitoringJobs(session.user.orgId),
      getCrawlerTelemetry(session.user.orgId),
    ]);

    return NextResponse.json({
      success: true,
      data: jobs,
      telemetry,
    });
  } catch (error) {
    return internalErrorResponse(error, "Failed to fetch monitoring jobs");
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
    return internalErrorResponse(error, "Failed to toggle monitoring status");
  }
}
