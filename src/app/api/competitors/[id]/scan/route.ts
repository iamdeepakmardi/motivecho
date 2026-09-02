import { NextResponse } from "next/server";
import { triggerImmediateScan } from "@/lib/services/monitoring";

interface ScanRequestBody {
  competitorName?: string;
  domain?: string;
  url?: string;
  monitoringFrequency?: string;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    let body: ScanRequestBody = {};
    try {
      body = await request.json();
    } catch {
      // Body is optional
    }

    const result = await triggerImmediateScan(id, {
      competitorName: body?.competitorName,
      domain: body?.domain,
      url: body?.url,
      monitoringFrequency: body?.monitoringFrequency,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to execute scan";
    console.error("POST /api/competitors/[id]/scan error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
