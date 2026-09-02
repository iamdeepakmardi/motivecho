import { NextResponse } from "next/server";
import { getMonitoringJobs, toggleJobStatus } from "@/lib/services/monitoring";

export async function GET() {
  try {
    const jobs = await getMonitoringJobs();
    return NextResponse.json({ success: true, data: jobs });
  } catch (error) {
    console.error("GET /api/monitoring error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch monitoring jobs" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const { competitorId } = await request.json();
    if (!competitorId) {
      return NextResponse.json(
        { success: false, error: "competitorId required" },
        { status: 400 },
      );
    }
    const updated = await toggleJobStatus(competitorId);
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error("PATCH /api/monitoring error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to toggle monitoring status" },
      { status: 500 },
    );
  }
}
