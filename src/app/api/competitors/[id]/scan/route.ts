import { NextResponse } from "next/server";
import { triggerImmediateScan } from "@/lib/services/monitoring";
import { getServerSession } from "@/lib/auth/server";
import { enforceRateLimit } from "@/lib/security/rate-limiter";
import { getCompetitorById } from "@/lib/services/competitors";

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
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { id } = await params;

    // Rate limit: 30 on-demand scans per hour per user
    const rl = enforceRateLimit(request, {
      limit: 30,
      windowMs: 60 * 60 * 1000,
      keyPrefix: "comp_scan",
      customKey: `comp_scan:${session.user.id}`,
    });

    if (rl.limited && rl.response) {
      return rl.response;
    }

    const comp = await getCompetitorById(id, session.user.orgId);
    if (!comp) {
      return NextResponse.json(
        { success: false, error: "Competitor not found" },
        { status: 404 },
      );
    }

    let body: ScanRequestBody = {};
    try {
      body = await request.json();
    } catch {
      // Body is optional
    }

    const result = await triggerImmediateScan(id, {
      competitorName: body?.competitorName || comp.name,
      domain: body?.domain || comp.domain,
      url: body?.url || `https://${comp.domain}`,
      monitoringFrequency:
        body?.monitoringFrequency || comp.monitoringFrequency,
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
