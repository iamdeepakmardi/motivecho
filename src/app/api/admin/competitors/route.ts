import { NextResponse } from "next/server";
import { db, schema, withDbTimeout } from "@/lib/db";
import { desc, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/server";
import { safeIsoString } from "@/lib/utils";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    // 1. Primary: Supabase PostgREST (Single batch HTTPS queries, no N+1, zero socket hangs)
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        const [{ data: comps, error: compErr }, { data: pages }, { data: jobs }] =
          await Promise.all([
            supabase
              .from("competitors")
              .select("*")
              .order("created_at", { ascending: false }),
            supabase.from("competitor_pages").select("id, competitor_id"),
            supabase.from("monitoring_jobs").select("id, competitor_id, next_scan_at"),
          ]);

        if (!compErr && comps && comps.length > 0) {
          const pageCounts = new Map<string, number>();
          (pages || []).forEach((p: any) => {
            pageCounts.set(p.competitor_id, (pageCounts.get(p.competitor_id) || 0) + 1);
          });

          const jobMap = new Map<string, any>();
          (jobs || []).forEach((j: any) => {
            jobMap.set(j.competitor_id, j);
          });

          const list = comps.map((c: any) => ({
            id: c.id,
            orgId: c.org_id,
            name: c.name,
            domain: c.domain,
            logoUrl: c.logo_url,
            industry: c.industry,
            monitoringFrequency: c.monitoring_frequency,
            status: c.status,
            riskScore: c.risk_score,
            changesCount: c.changes_count,
            highImpactChangesCount: c.high_impact_changes_count,
            lastChangeAt: safeIsoString(c.last_change_at),
            createdAt: safeIsoString(c.created_at),
            pagesCount: pageCounts.get(c.id) || 0,
            nextScanAt: jobMap.get(c.id)?.next_scan_at
              ? safeIsoString(jobMap.get(c.id).next_scan_at)
              : null,
          }));

          return NextResponse.json({
            success: true,
            data: list,
          });
        }
      } catch (sbErr) {
        console.warn("[AdminCompetitors] Supabase query notice:", sbErr);
      }
    }

    // 2. Secondary: Drizzle bulk fetch with fail-fast timeout (never N+1)
    if (db) {
      try {
        const allCompetitors = await withDbTimeout(
          db.query.competitors.findMany({
            orderBy: [desc(schema.competitors.createdAt)],
          }),
          2000,
          null,
        );

        if (allCompetitors && allCompetitors.length > 0) {
          const [allPages, allJobs] = await Promise.all([
            withDbTimeout(db.query.competitorPages.findMany(), 1500, []),
            withDbTimeout(db.query.monitoringJobs.findMany(), 1500, []),
          ]);

          const pageCounts = new Map<string, number>();
          (allPages || []).forEach((p) => {
            pageCounts.set(p.competitorId, (pageCounts.get(p.competitorId) || 0) + 1);
          });

          const jobMap = new Map<string, any>();
          (allJobs || []).forEach((j) => {
            jobMap.set(j.competitorId, j);
          });

          const list = allCompetitors.map((c) => ({
            id: c.id,
            orgId: c.orgId,
            name: c.name,
            domain: c.domain,
            logoUrl: c.logoUrl,
            industry: c.industry,
            monitoringFrequency: c.monitoringFrequency,
            status: c.status,
            riskScore: c.riskScore,
            changesCount: c.changesCount,
            highImpactChangesCount: c.highImpactChangesCount,
            lastChangeAt: safeIsoString(c.lastChangeAt),
            createdAt: safeIsoString(c.createdAt),
            pagesCount: pageCounts.get(c.id) || 0,
            nextScanAt: jobMap.get(c.id)?.nextScanAt
              ? safeIsoString(jobMap.get(c.id).nextScanAt)
              : null,
          }));

          return NextResponse.json({
            success: true,
            data: list,
          });
        }
      } catch (dbErr) {
        console.warn("[AdminCompetitors] Drizzle query fallback:", dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      data: [],
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to fetch global competitors";
    const status =
      message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
