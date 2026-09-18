import { NextResponse } from "next/server";
import { triggerImmediateScan } from "@/lib/services/monitoring";
import { enforceRateLimit } from "@/lib/security/rate-limiter";
import { getServerSession } from "@/lib/auth/server";
import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

interface ScanRequestBody {
  competitorId?: string;
  competitorName?: string;
  domain?: string;
  url?: string;
  monitoringFrequency?: string;
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const clientKey = session.user.id;

    // Rate limit: 15 scans per 10 minutes per authenticated user
    const rl = enforceRateLimit(request, {
      limit: 15,
      windowMs: 10 * 60 * 1000,
      keyPrefix: "scan",
      customKey: `scan:user:${clientKey}`,
    });

    if (rl.limited && rl.response) {
      return rl.response;
    }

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
    return internalErrorResponse(error, "Failed to execute scan");
  }
}
