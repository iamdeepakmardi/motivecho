import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { getCompetitors } from "@/lib/services/competitors";
import { getChanges } from "@/lib/services/changes";
import { getAlerts } from "@/lib/services/alerts";
import { getReports } from "@/lib/services/reports";
import { getInsights } from "@/lib/services/insights";
import { getMonitoringJobs } from "@/lib/services/monitoring";
import { MemoryCache } from "@/lib/cache/memory-cache";

/**
 * GET /api/bootstrap
 *
 * Consolidates 6 independent dashboard entity fetches into a single HTTP response.
 * Reduces Cloudflare Worker invocations by 83% on every dashboard page visit,
 * keeping the application comfortably within the 100,000 requests/day Free Tier quota.
 */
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
    const cacheKey = `bootstrap_data:${orgId}`;

    const data = await MemoryCache.getOrSet(
      cacheKey,
      async () => {
        const [
          competitors,
          changes,
          alerts,
          reports,
          insights,
          jobs,
        ] = await Promise.all([
          getCompetitors(orgId).catch((err) => {
            console.warn("[Bootstrap] getCompetitors fallback:", err);
            return [];
          }),
          getChanges(undefined, orgId).catch((err) => {
            console.warn("[Bootstrap] getChanges fallback:", err);
            return [];
          }),
          getAlerts(orgId).catch((err) => {
            console.warn("[Bootstrap] getAlerts fallback:", err);
            return [];
          }),
          getReports(orgId).catch((err) => {
            console.warn("[Bootstrap] getReports fallback:", err);
            return [];
          }),
          getInsights(orgId).catch((err) => {
            console.warn("[Bootstrap] getInsights fallback:", err);
            return [];
          }),
          getMonitoringJobs(orgId).catch((err) => {
            console.warn("[Bootstrap] getMonitoringJobs fallback:", err);
            return [];
          }),
        ]);

        return {
          competitors,
          changes,
          alerts,
          reports,
          insights,
          jobs,
          user: session.user,
        };
      },
      15, // 15-second TTL microcache for fast in-session tab navigations
      [`org:${orgId}`],
    );

    const response = NextResponse.json({
      success: true,
      data,
    });

    response.headers.set(
      "Cache-Control",
      "private, no-cache, no-store, must-revalidate",
    );

    return response;
  } catch (error) {
    console.error("GET /api/bootstrap error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load dashboard bootstrap state" },
      { status: 500 },
    );
  }
}
