import { NextResponse } from "next/server";
import { triggerImmediateScan } from "@/lib/services/monitoring";

export async function POST(request: Request) {
  try {
    let body: any = {};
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
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    console.error("POST /api/scan error:", error);
    return NextResponse.json({ 
      success: false, 
      error: error?.message || "Failed to execute scan" 
    }, { status: 500 });
  }
}
