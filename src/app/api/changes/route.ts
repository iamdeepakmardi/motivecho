import { NextResponse } from "next/server";
import { getChanges } from "@/lib/services/changes";
import { getServerSession } from "@/lib/auth/server";
import { internalErrorResponse } from "@/lib/api/error";
import { subDays } from "date-fns";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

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

    const { searchParams } = new URL(request.url);
    const competitorId = searchParams.get("competitorId") || undefined;
    const impact =
      (searchParams.get("impact") as "low" | "medium" | "high") || undefined;
    const type = searchParams.get("type") || undefined;
    const reviewed =
      searchParams.get("reviewed") !== null
        ? searchParams.get("reviewed") === "true"
        : undefined;
    const limit = parseInt(searchParams.get("limit") || "100", 10);
    const offset = parseInt(searchParams.get("offset") || "0", 10);

    // Resolve workspace tier to enforce history limits (Scout/Free: 30-day window, Pro: unlimited)
    let tier = "free";
    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    if (supabase) {
      try {
        const { data: org } = await supabase
          .from("organizations")
          .select("tier")
          .eq("id", orgId)
          .maybeSingle();
        if (org?.tier) tier = org.tier;
      } catch (err) {
        console.warn("[GET /api/changes] Supabase tier check notice:", err);
      }
    } else if (db) {
      try {
        const org = await db.query.organizations.findFirst({
          where: eq(schema.organizations.id, orgId),
          columns: { tier: true },
        });
        if (org?.tier) tier = org.tier;
      } catch (err) {
        console.warn("[GET /api/changes] DB tier check notice:", err);
      }
    }

    const isFree = tier.toLowerCase() !== "pro";
    const sinceDate = isFree ? subDays(new Date(), 30) : undefined;

    const changes = await getChanges(
      {
        competitorId,
        impact,
        type,
        reviewed,
        limit,
        offset,
        sinceDate,
      },
      orgId,
    );
    return NextResponse.json({ success: true, data: changes });
  } catch (error) {
    return internalErrorResponse(error, "Failed to fetch changes");
  }
}
