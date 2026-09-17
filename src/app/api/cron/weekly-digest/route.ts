import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, gte, and, inArray, desc } from "drizzle-orm";
import { sendWeeklyDigestEmail } from "@/lib/services/email/resend";
import { subDays, format } from "date-fns";

import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

const CRON_SECRET = process.env.CRON_SECRET || "";
const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET || "";

function isAuthorized(request: Request): boolean {
  if (
    process.env.NODE_ENV === "production" &&
    !CRON_SECRET &&
    !INTERNAL_API_SECRET
  ) {
    console.error(
      "[CRON] Neither CRON_SECRET nor INTERNAL_API_SECRET configured in production. Rejecting request.",
    );
    return false;
  }
  if (!CRON_SECRET && !INTERNAL_API_SECRET) {
    return process.env.NODE_ENV !== "production";
  }

  const authHeader = request.headers.get("Authorization");
  const xSecret = request.headers.get("x-cron-secret");
  const xInternal = request.headers.get("x-internal-secret");
  const { searchParams } = new URL(request.url);
  // Disallow query parameter secrets in production to prevent URL logging in proxies/analytics
  const allowQuerySecret = process.env.NODE_ENV !== "production";
  const querySecret = allowQuerySecret ? searchParams.get("secret") : null;

  const matchesCron =
    Boolean(CRON_SECRET) &&
    (authHeader === `Bearer ${CRON_SECRET}` ||
      xSecret === CRON_SECRET ||
      (querySecret !== null && querySecret === CRON_SECRET));

  const matchesInternal =
    Boolean(INTERNAL_API_SECRET) &&
    (authHeader === `Bearer ${INTERNAL_API_SECRET}` ||
      xInternal === INTERNAL_API_SECRET ||
      (querySecret !== null && querySecret === INTERNAL_API_SECRET));

  return matchesCron || matchesInternal;
}

export async function GET(request: Request) {
  return POST(request);
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized cron execution" },
      { status: 401 },
    );
  }

  const startTime = Date.now();

  try {
    if (!db) {
      return NextResponse.json({
        success: true,
        message: "No database connected. Weekly digest skipped in memory mode.",
        sent: 0,
      });
    }

    // 1. Fetch users with weeklyDigestEmail enabled
    const subscribedSettings = await db.query.userNotificationSettings.findMany(
      {
        where: eq(schema.userNotificationSettings.weeklyDigestEmail, true),
      },
    );

    if (subscribedSettings.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No users currently subscribed to weekly digest.",
        sent: 0,
      });
    }

    const sevenDaysAgo = subDays(new Date(), 7);
    const dateRangeLabel = `${format(sevenDaysAgo, "MMM d")} - ${format(new Date(), "MMM d, yyyy")}`;
    const reportUrl = `${process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com"}/app/reports`;

    let totalSent = 0;
    const errors: string[] = [];

    for (const setting of subscribedSettings) {
      try {
        const user = await db.query.users.findFirst({
          where: eq(schema.users.id, setting.userId),
        });

        if (!user || !user.email || user.status === "suspended") continue;

        const orgId = user.orgId || "default-org";

        // Fetch competitors belonging to this organization
        const orgCompetitors = await db.query.competitors.findMany({
          where: eq(schema.competitors.orgId, orgId),
        });

        if (orgCompetitors.length === 0) continue;

        const competitorIds = orgCompetitors.map((c) => c.id);

        // Fetch changes from the past 7 days for these competitors
        const recentChanges = await db.query.changes.findMany({
          where: and(
            inArray(schema.changes.competitorId, competitorIds),
            gte(schema.changes.detectedAt, sevenDaysAgo),
          ),
          orderBy: [desc(schema.changes.detectedAt)],
          limit: 20,
        });

        // Even if 0 changes, notify user that monitoring remained steady or format digest
        const competitorMap = new Map(
          orgCompetitors.map((c) => [c.id, c.name]),
        );

        const topChanges = recentChanges.slice(0, 5).map((c) => ({
          competitorName:
            competitorMap.get(c.competitorId) || "Tracked Competitor",
          title: c.title,
          impact: c.impact || "medium",
          aiExplanation: c.aiExplanation || "",
        }));

        const highImpactCount = recentChanges.filter(
          (c) => c.impact === "high",
        ).length;

        const summary =
          recentChanges.length > 0
            ? `${recentChanges.length} competitor update(s) detected across ${orgCompetitors.length} tracked competitor(s), including ${highImpactCount} high-impact strategic move(s).`
            : `All ${orgCompetitors.length} tracked competitor(s) monitored actively. No major positioning shifts recorded this week.`;

        await sendWeeklyDigestEmail({
          to: user.email,
          periodLabel: dateRangeLabel,
          competitorsCount: orgCompetitors.length,
          changesCount: recentChanges.length,
          highImpactCount,
          executiveSummary: summary,
          topChanges,
          reportUrl,
        });

        totalSent++;
      } catch (userErr) {
        console.error(
          `Error sending weekly digest to user ${setting.userId}:`,
          userErr,
        );
        errors.push(String(userErr));
      }
    }

    return NextResponse.json({
      success: true,
      message: `Weekly digest sent to ${totalSent} recipient(s).`,
      sent: totalSent,
      errors: errors.length > 0 ? errors : undefined,
      durationMs: Date.now() - startTime,
    });
  } catch (error: unknown) {
    return internalErrorResponse(error, "Weekly digest error");
  }
}
