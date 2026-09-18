import { NextResponse } from "next/server";
import { triggerImmediateScan } from "@/lib/services/monitoring";
import { getServerSession } from "@/lib/auth/server";
import { enforceRateLimit } from "@/lib/security/rate-limiter";
import { getCompetitorById } from "@/lib/services/competitors";
import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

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

    // Enforce tier access: on-demand instant crawling is a Radar Pro capability
    let orgTier = "free";
    try {
      const { getSupabaseAdmin } = await import("@/lib/supabase/admin");
      const supabase = getSupabaseAdmin();
      if (supabase) {
        const { data: org } = await supabase
          .from("organizations")
          .select("tier")
          .eq("id", session.user.orgId)
          .maybeSingle();
        if (org?.tier) orgTier = org.tier.toLowerCase();
      } else {
        const { db, schema, withDbTimeout } = await import("@/lib/db");
        const { eq } = await import("drizzle-orm");
        if (db) {
          const org = await withDbTimeout(
            () =>
              db!.query.organizations.findFirst({
                where: eq(schema.organizations.id, session.user.orgId),
                columns: { tier: true },
              }),
            1500,
            null,
          );
          if (org?.tier) orgTier = org.tier.toLowerCase();
        }
      }
    } catch (tierErr) {
      console.warn(
        "[POST /api/competitors/:id/scan] Tier verification notice:",
        tierErr,
      );
    }

    if (orgTier !== "pro") {
      return NextResponse.json(
        {
          success: false,
          code: "PRO_TIER_REQUIRED",
          error:
            "Instant on-demand crawling requires Radar Pro. Your Free (Scout) plan monitors competitors via scheduled automated daily scans.",
        },
        { status: 403 },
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
    return internalErrorResponse(error, "Failed to execute scan");
  }
}
