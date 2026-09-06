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

          const knownDomains = new Set(comps.map((c: any) => c.domain.toLowerCase()));

          // Fetch globalDomains to ensure removed client domains stay in Admin
          const { data: gDoms } = await supabase.from("global_domains").select("*");
          const { data: gPages } = await supabase.from("global_domain_pages").select("domain");

          const gPageCounts = new Map<string, number>();
          (gPages || []).forEach((gp: any) => {
            const dom = gp.domain?.toLowerCase();
            if (dom) gPageCounts.set(dom, (gPageCounts.get(dom) || 0) + 1);
          });

          const moatCompetitors = (gDoms || [])
            .filter((gd: any) => !knownDomains.has(gd.domain.toLowerCase()))
            .map((gd: any) => ({
              id: gd.id || `gdom-${gd.domain}`,
              orgId: "global-moat",
              name: gd.name || gd.domain,
              domain: gd.domain,
              logoUrl: gd.logo_url,
              industry: gd.industry || "Technology",
              monitoringFrequency: gd.monitoring_frequency || "daily",
              status: gd.status || "active",
              riskScore: 50,
              changesCount: gd.total_changes_count || 0,
              highImpactChangesCount: 0,
              lastChangeAt: safeIsoString(gd.last_scanned_at || gd.tracking_since),
              createdAt: safeIsoString(gd.tracking_since),
              pagesCount: gPageCounts.get(gd.domain.toLowerCase()) || 1,
              nextScanAt: gd.next_scan_at ? safeIsoString(gd.next_scan_at) : null,
            }));

          return NextResponse.json({
            success: true,
            data: [...list, ...moatCompetitors],
          });
        }
      } catch (sbErr) {
        console.warn("[AdminCompetitors] Supabase query notice:", sbErr);
      }
    }

    // 2. Secondary: Drizzle bulk fetch with fail-fast timeout (never N+1)
    if (db) {
      try {
        const [allCompetitors, allGlobalDomains, allGlobalPages] = await Promise.all([
          withDbTimeout(
            db.query.competitors.findMany({
              orderBy: [desc(schema.competitors.createdAt)],
            }),
            2000,
            [],
          ),
          withDbTimeout(db.query.globalDomains.findMany(), 2000, []),
          withDbTimeout(db.query.globalDomainPages.findMany(), 2000, []),
        ]);

        const [allPages, allJobs] = await Promise.all([
          withDbTimeout(db.query.competitorPages.findMany(), 3500, []),
          withDbTimeout(db.query.monitoringJobs.findMany(), 3500, []),
        ]);

        const pageCounts = new Map<string, number>();
        (allPages || []).forEach((p) => {
          pageCounts.set(p.competitorId, (pageCounts.get(p.competitorId) || 0) + 1);
        });

        const jobMap = new Map<string, any>();
        (allJobs || []).forEach((j) => {
          jobMap.set(j.competitorId, j);
        });

        const list = (allCompetitors || []).map((c) => ({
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

        const knownDomains = new Set((allCompetitors || []).map((c) => c.domain.toLowerCase()));

        const gPageCounts = new Map<string, number>();
        (allGlobalPages || []).forEach((gp) => {
          const dom = gp.domain?.toLowerCase();
          if (dom) gPageCounts.set(dom, (gPageCounts.get(dom) || 0) + 1);
        });

        const moatCompetitors = (allGlobalDomains || [])
          .filter((gd) => !knownDomains.has(gd.domain.toLowerCase()))
          .map((gd) => ({
            id: gd.id,
            orgId: "global-moat",
            name: gd.name,
            domain: gd.domain,
            logoUrl: gd.logoUrl,
            industry: gd.industry,
            monitoringFrequency: gd.monitoringFrequency,
            status: gd.status,
            riskScore: 50,
            changesCount: gd.totalChangesCount,
            highImpactChangesCount: 0,
            lastChangeAt: safeIsoString(gd.lastScannedAt || gd.trackingSince),
            createdAt: safeIsoString(gd.trackingSince),
            pagesCount: gPageCounts.get(gd.domain.toLowerCase()) || 1,
            nextScanAt: gd.nextScanAt ? safeIsoString(gd.nextScanAt) : null,
          }));

        return NextResponse.json({
          success: true,
          data: [...list, ...moatCompetitors],
        });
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
