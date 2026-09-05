import { NextResponse } from "next/server";
import {
  getAlerts,
  markAlertRead,
  dismissAlert,
  markAllAlertsRead,
} from "@/lib/services/alerts";
import { getServerSession } from "@/lib/auth/server";
import { MemoryCache } from "@/lib/cache/memory-cache";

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
    const alerts = await getAlerts(orgId);
    return NextResponse.json({ success: true, data: alerts });
  } catch (error) {
    console.error("GET /api/alerts error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch alerts" },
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

    const orgId = session.user.orgId;
    const body = await request.json().catch(() => ({}));
    const { id, action } = body;

    if (action === "mark_all_read") {
      await markAllAlertsRead(orgId);
      MemoryCache.invalidateTag(`org:${orgId}`);
      return NextResponse.json({
        success: true,
        message: "All alerts marked as read",
      });
    }

    if (action === "read" && id) {
      await markAlertRead(id, orgId);
    } else if (action === "dismiss" && id) {
      await dismissAlert(id, orgId);
    }

    MemoryCache.invalidateTag(`org:${orgId}`);

    return NextResponse.json({
      success: true,
      message: `Alert updated (${action})`,
    });
  } catch (error) {
    console.error("PATCH /api/alerts error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update alert" },
      { status: 500 },
    );
  }
}
