import { NextResponse } from "next/server";
import { triggerImmediateScan } from "@/lib/services/monitoring";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let body: any = {};
    try {
      body = await request.json();
    } catch {
      // Body is optional
    }

    const result = await triggerImmediateScan(id, {
      competitorName: body?.competitorName,
      domain: body?.domain,
      url: body?.url,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    console.error("POST /api/competitors/[id]/scan error:", error);
    return NextResponse.json({ 
      success: false, 
      error: error?.message || "Failed to execute scan" 
    }, { status: 500 });
  }
}
