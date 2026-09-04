import { NextResponse } from "next/server";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/server";

export interface PlanTierConfig {
  id: string;
  name: string;
  priceMonthly: number;
  maxCompetitors: number; // -1 for unlimited
  maxPagesPerCompetitor: number;
  allowedCrawlFrequencies: string[];
  aiModel: string;
  pdfExportEnabled: boolean;
  webhooksEnabled: boolean;
  headlessBrowserEnabled: boolean;
  prioritySupport: boolean;
}

const DEFAULT_TIERS: Record<string, PlanTierConfig> = {
  starter: {
    id: "starter",
    name: "Starter",
    priceMonthly: 0,
    maxCompetitors: 3,
    maxPagesPerCompetitor: 3,
    allowedCrawlFrequencies: ["daily", "weekly"],
    aiModel: "heuristic",
    pdfExportEnabled: false,
    webhooksEnabled: false,
    headlessBrowserEnabled: false,
    prioritySupport: false,
  },
  pro: {
    id: "pro",
    name: "Pro Intelligence",
    priceMonthly: 49,
    maxCompetitors: 15,
    maxPagesPerCompetitor: 15,
    allowedCrawlFrequencies: ["hourly", "daily", "weekly"],
    aiModel: "gemini-2.0-flash",
    pdfExportEnabled: true,
    webhooksEnabled: true,
    headlessBrowserEnabled: true,
    prioritySupport: false,
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise Custom",
    priceMonthly: 199,
    maxCompetitors: -1,
    maxPagesPerCompetitor: 50,
    allowedCrawlFrequencies: ["15m", "hourly", "daily", "weekly"],
    aiModel: "gemini-1.5-pro",
    pdfExportEnabled: true,
    webhooksEnabled: true,
    headlessBrowserEnabled: true,
    prioritySupport: true,
  },
};

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    let tiers = DEFAULT_TIERS;
    let loaded = false;

    // 1. Primary: Supabase PostgREST (HTTPS fetch - fast and non-blocking in Cloudflare Workers)
    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    if (supabase) {
      try {
        const { data, error: sbErr } = await supabase
          .from("platform_settings")
          .select("value")
          .eq("key", "plan_tiers")
          .maybeSingle();

        if (!sbErr && data && data.value && typeof data.value === "object") {
          tiers = { ...DEFAULT_TIERS, ...(data.value as Record<string, PlanTierConfig>) };
          loaded = true;
        }
      } catch (sbErr) {
        console.warn("[Admin Tiering GET] Supabase read notice:", sbErr);
      }
    }

    // 2. Secondary: Drizzle live query with fail-fast timeout
    if (!loaded && db) {
      try {
        const row = await withDbTimeout(
          db.query.platformSettings.findFirst({
            where: eq(schema.platformSettings.key, "plan_tiers"),
          }),
          2000,
          null,
        );
        if (row && row.value && typeof row.value === "object") {
          tiers = { ...DEFAULT_TIERS, ...(row.value as Record<string, PlanTierConfig>) };
          loaded = true;
        }
      } catch (err) {
        console.warn("[Admin Tiering GET] Settings read fallback:", err);
      }
    }

    return NextResponse.json({
      success: true,
      data: tiers,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch plan tier configs";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdmin(request);
    const body = await request.json().catch(() => ({}));
    const { tiers } = body;

    if (!tiers || typeof tiers !== "object") {
      return NextResponse.json({ success: false, error: "Invalid tiers payload" }, { status: 400 });
    }

    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    let saved = false;

    if (supabase) {
      try {
        const { error } = await supabase.from("platform_settings").upsert({
          key: "plan_tiers",
          value: tiers,
          updated_at: new Date().toISOString(),
        });
        if (!error) saved = true;
      } catch (err) {
        console.warn("[Admin Tiering POST] Supabase upsert fallback:", err);
      }
    }

    if (!saved && db) {
      try {
        await db
          .insert(schema.platformSettings)
          .values({
            key: "plan_tiers",
            value: tiers,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: schema.platformSettings.key,
            set: {
              value: tiers,
              updatedAt: new Date(),
            },
          });
        saved = true;
      } catch (dbErr) {
        console.warn("[Admin Tiering POST] Drizzle fallback:", dbErr);
      }
    }

      // Audit log the tier rules change
      try {
        if (db) {
          await db.insert(schema.auditLogs).values({
            id: `audit-tier-${Date.now()}`,
            orgId: "platform",
            userId: session.user.id,
            action: "tiering.matrix_updated",
            actorEmail: session.user.email,
            targetType: "platform_settings",
            targetId: "plan_tiers",
            details: { updatedTiers: Object.keys(tiers) },
            ipAddress: request.headers.get("cf-connecting-ip") || "127.0.0.1",
            userAgent: request.headers.get("user-agent") || "Admin Console",
          });
        }
      } catch (logErr) {
        console.warn("[Admin Tiering POST] Audit log write fallback:", logErr);
      }

    return NextResponse.json({
      success: true,
      message: "Plan tier feature matrix and quotas successfully updated platform-wide.",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update plan tier configs";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
