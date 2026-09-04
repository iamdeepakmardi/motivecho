import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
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
    if (db) {
      try {
        const row = await db.query.platformSettings.findFirst({
          where: eq(schema.platformSettings.key, "plan_tiers"),
        });
        if (row && row.value && typeof row.value === "object") {
          tiers = { ...DEFAULT_TIERS, ...(row.value as Record<string, PlanTierConfig>) };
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

    if (db) {
      // Upsert into platformSettings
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

      // Audit log the tier rules change
      try {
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
      } catch (logErr) {
        console.warn("[Admin Tiering POST] Audit log write fallback:", logErr);
      }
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
