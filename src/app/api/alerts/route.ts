import { NextResponse } from "next/server";
import { getAlerts, markAlertRead, dismissAlert } from "@/lib/services/alerts";

export async function GET() {
  try {
    const alerts = await getAlerts();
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
    const body = await request.json();
    const { id, action } = body;

    if (action === "read") {
      await markAlertRead(id);
    } else if (action === "dismiss") {
      await dismissAlert(id);
    }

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
