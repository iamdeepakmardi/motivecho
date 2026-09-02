import { NextResponse } from "next/server";
import { triggerImmediateScan } from "@/lib/services/monitoring";

interface ScanRequestBody {
  competitorId?: string;
  competitorName?: string;
  domain?: string;
  url?: string;
  monitoringFrequency?: string;
}

export async function POST(request: Request) {
  try {
    let body: ScanRequestBody = {};
    try {
      body = await request.json();
    } catch {
      // Body optional
    }

    const competitorId = body?.competitorId || `comp-${Date.now()}`;
    const result = await triggerImmediateScan(competitorId, {
      competitorName: body?.competitorName,
      domain: body?.domain,
      url: body?.url,
      monitoringFrequency: body?.monitoringFrequency,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to execute scan";
    console.error("POST /api/scan error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
