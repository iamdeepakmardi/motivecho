import { db, schema } from "@/lib/db";
import { eq, desc, and } from "drizzle-orm";
import { Competitor } from "@/lib/mock-data/types";
import { safeIsoString } from "@/lib/utils";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { MemoryCache } from "@/lib/cache/memory-cache";
import {
  addGlobalDomain,
  saveGlobalDomainPages,
  recordGlobalChange,
  getLatestVaultScreenshot,
} from "./vault";

// Runtime cache for live queries
let memoryCompetitors: Competitor[] = [];

export async function getCompetitors(orgId?: string): Promise<Competitor[]> {
  // 1. Try Supabase PostgREST (primary edge persistence)
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      let query = supabase
        .from("competitors")
        .select("*")
        .order("last_change_at", { ascending: false });

      if (orgId) {
        query = query.eq("org_id", orgId);
      }

      const { data, error } = await query;
      if (!error && data && data.length > 0) {
        return data.map((r: any) => ({
          id: r.id,
          name: r.name,
          domain: r.domain,
          logoUrl: r.logo_url || undefined,
          industry: r.industry,
          domainType: (r.domain_type ||
            "competitor") as Competitor["domainType"],
          monitoringFrequency:
            (r.monitoring_frequency as "hourly" | "daily" | "weekly") ||
            "daily",
          status: (r.status as "active" | "paused" | "error") || "active",
          riskScore: r.risk_score ?? 0,
          changesCount: r.changes_count ?? 0,
          highImpactChangesCount: r.high_impact_changes_count ?? 0,
          lastChangeAt: safeIsoString(r.last_change_at),
          currentHeadline: r.current_headline || "",
          currentPositioning: r.current_positioning || "",
          currentPricingSummary: r.current_pricing_summary || "",
          featureCategories: (r.feature_categories as string[]) || [],
          createdAt: safeIsoString(r.created_at),
        }));
      }
    } catch (err) {
      console.warn("[Competitors] Supabase query notice:", err);
    }
  }

  // 2. Try Drizzle
  if (db) {
    try {
      const records = await db.query.competitors.findMany({
        where: orgId ? eq(schema.competitors.orgId, orgId) : undefined,
        orderBy: [desc(schema.competitors.lastChangeAt)],
      });
      if (records && records.length > 0) {
        return records.map((r) => ({
          id: r.id,
          orgId: r.orgId || orgId,
          name: r.name,
          domain: r.domain,
          logoUrl: r.logoUrl || undefined,
          industry: r.industry,
          domainType: (r.domainType ||
            "competitor") as Competitor["domainType"],
          monitoringFrequency:
            (r.monitoringFrequency as "hourly" | "daily" | "weekly") || "daily",
          status: (r.status as "active" | "paused" | "error") || "active",
          riskScore: r.riskScore ?? 0,
          changesCount: r.changesCount ?? 0,
          highImpactChangesCount: r.highImpactChangesCount ?? 0,
          lastChangeAt: safeIsoString(r.lastChangeAt),
          currentHeadline: r.currentHeadline || "",
          currentPositioning: r.currentPositioning || "",
          currentPricingSummary: r.currentPricingSummary || "",
          featureCategories: (r.featureCategories as string[]) || [],
          createdAt: safeIsoString(r.createdAt),
        }));
      }
    } catch (err) {
      console.warn("DB query failed, falling back to memory:", err);
    }
  }
  return memoryCompetitors;
}

export async function getCompetitorById(
  id: string,
  orgId?: string,
): Promise<Competitor | null> {
  // 1. Try Supabase PostgREST
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      let query = supabase.from("competitors").select("*").eq("id", id);
      if (orgId) {
        query = query.eq("org_id", orgId);
      }
      const { data, error } = await query.maybeSingle();
      if (!error && data) {
        return {
          id: data.id,
          orgId: data.org_id || orgId,
          name: data.name,
          domain: data.domain,
          logoUrl: data.logo_url || undefined,
          industry: data.industry,
          domainType: (data.domain_type ||
            "competitor") as Competitor["domainType"],
          monitoringFrequency:
            (data.monitoring_frequency as "hourly" | "daily" | "weekly") ||
            "daily",
          status: (data.status as "active" | "paused" | "error") || "active",
          riskScore: data.risk_score ?? 0,
          changesCount: data.changes_count ?? 0,
          highImpactChangesCount: data.high_impact_changes_count ?? 0,
          lastChangeAt: safeIsoString(data.last_change_at),
          currentHeadline: data.current_headline || "",
          currentPositioning: data.current_positioning || "",
          currentPricingSummary: data.current_pricing_summary || "",
          featureCategories: (data.feature_categories as string[]) || [],
          createdAt: safeIsoString(data.created_at),
        };
      }
    } catch (err) {
      console.warn("[CompetitorById] Supabase query notice:", err);
    }
  }

  // 2. Try Drizzle
  if (db) {
    try {
      const condition = orgId
        ? and(
            eq(schema.competitors.id, id),
            eq(schema.competitors.orgId, orgId),
          )
        : eq(schema.competitors.id, id);

      const r = await db.query.competitors.findFirst({
        where: condition,
      });
      if (r) {
        return {
          id: r.id,
          orgId: r.orgId || orgId,
          name: r.name,
          domain: r.domain,
          logoUrl: r.logoUrl || undefined,
          industry: r.industry,
          domainType: (r.domainType ||
            "competitor") as Competitor["domainType"],
          monitoringFrequency:
            (r.monitoringFrequency as "hourly" | "daily" | "weekly") || "daily",
          status: (r.status as "active" | "paused" | "error") || "active",
          riskScore: r.riskScore ?? 0,
          changesCount: r.changesCount ?? 0,
          highImpactChangesCount: r.highImpactChangesCount ?? 0,
          lastChangeAt: safeIsoString(r.lastChangeAt),
          currentHeadline: r.currentHeadline || "",
          currentPositioning: r.currentPositioning || "",
          currentPricingSummary: r.currentPricingSummary || "",
          featureCategories: (r.featureCategories as string[]) || [],
          createdAt: safeIsoString(r.createdAt),
        };
      }
    } catch (err) {
      console.warn("DB query failed, falling back to memory:", err);
    }
  }
  return memoryCompetitors.find((c) => c.id === id) || null;
}

export async function createCompetitor(
  input: {
    name: string;
    domain: string;
    industry: string;
    domainType?: "competitor" | "own" | "partner" | "market_signal";
    monitoringFrequency?: "hourly" | "daily" | "weekly";
    featureCategories?: string[];
  },
  orgId: string = "default-org",
): Promise<Competitor> {
  const newComp: Competitor = {
    id: `comp-${Date.now()}`,
    name: input.name,
    domain: input.domain.replace(/^https?:\/\//, "").replace(/\/$/, ""),
    industry: input.industry,
    domainType: input.domainType || "competitor",
    monitoringFrequency: input.monitoringFrequency || "daily",
    status: "active",
    riskScore: 50,
    changesCount: 0,
    highImpactChangesCount: 0,
    lastChangeAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    currentHeadline: "Monitoring initialized",
    currentPositioning: "Analyzing initial page scans",
    currentPricingSummary: "Analyzing initial pricing tables",
    featureCategories: Array.isArray(input.featureCategories)
      ? input.featureCategories
      : [],
  };

  // Check if domain already has an existing screenshot in the Global Radar Vault
  let latestVaultScreenshot: string | null = null;
  try {
    latestVaultScreenshot = await getLatestVaultScreenshot(newComp.domain);
  } catch (lookupErr) {
    console.warn(
      "[Competitor Create] Vault screenshot lookup notice:",
      lookupErr,
    );
  }

  // 1. Supabase PostgREST (primary edge persistence)
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase.from("competitors").insert({
        id: newComp.id,
        org_id: orgId,
        name: newComp.name,
        domain: newComp.domain,
        industry: newComp.industry,
        domain_type: newComp.domainType,
        monitoring_frequency: newComp.monitoringFrequency,
        status: newComp.status,
        risk_score: newComp.riskScore,
        changes_count: newComp.changesCount,
        high_impact_changes_count: newComp.highImpactChangesCount,
        last_change_at: newComp.lastChangeAt,
        current_headline: newComp.currentHeadline,
        current_positioning: newComp.currentPositioning,
        current_pricing_summary: newComp.currentPricingSummary,
        feature_categories: newComp.featureCategories,
      });

      const rootPageId = `page-${newComp.id}-root`;
      await supabase.from("competitor_pages").insert({
        id: rootPageId,
        competitor_id: newComp.id,
        page_type: "homepage",
        url: `https://${newComp.domain}`,
        path: "/",
        status: "active",
        discovered_via: "manual",
        last_screenshot_url: latestVaultScreenshot || null,
        last_crawled_at: latestVaultScreenshot
          ? new Date().toISOString()
          : null,
      });

      await supabase.from("monitoring_jobs").insert({
        id: `job-${newComp.id}`,
        competitor_id: newComp.id,
        pages_monitored: 1,
        last_scan_at: new Date().toISOString(),
        next_scan_at: new Date().toISOString(),
        status: "active",
      });
    } catch (sbErr) {
      console.warn("[Competitor Create] Supabase notice:", sbErr);
    }
  }

  // 2. Drizzle (direct DB fallback)
  if (db) {
    try {
      await db
        .insert(schema.competitors)
        .values({
          id: newComp.id,
          orgId,
          name: newComp.name,
          domain: newComp.domain,
          industry: newComp.industry,
          domainType: newComp.domainType,
          monitoringFrequency: newComp.monitoringFrequency,
          status: newComp.status,
          riskScore: newComp.riskScore,
          changesCount: newComp.changesCount,
          highImpactChangesCount: newComp.highImpactChangesCount,
          lastChangeAt: new Date(),
          currentHeadline: newComp.currentHeadline,
          currentPositioning: newComp.currentPositioning,
          currentPricingSummary: newComp.currentPricingSummary,
          featureCategories: newComp.featureCategories,
        })
        .onConflictDoNothing();

      const rootPageId = `page-${newComp.id}-root`;
      await db
        .insert(schema.competitorPages)
        .values({
          id: rootPageId,
          competitorId: newComp.id,
          pageType: "homepage",
          url: `https://${newComp.domain}`,
          path: "/",
          status: "active",
          discoveredVia: "manual",
          lastScreenshotUrl: latestVaultScreenshot || null,
          lastCrawledAt: latestVaultScreenshot ? new Date() : null,
        })
        .onConflictDoNothing();

      await db
        .insert(schema.monitoringJobs)
        .values({
          id: `job-${newComp.id}`,
          competitorId: newComp.id,
          pagesMonitored: 1,
          lastScanAt: new Date(),
          nextScanAt: new Date(),
          status: "active",
        })
        .onConflictDoNothing();
    } catch (err) {
      console.warn("DB competitor creation notice:", err);
    }
  }

  // 3. Register domain into Global Radar Vault (Data Moat) for permanent archiving & future scannings
  try {
    await addGlobalDomain({
      domain: newComp.domain,
      name: newComp.name,
      industry: newComp.industry,
      isAdminTracked: true,
      status: "active",
      monitoringFrequency: newComp.monitoringFrequency,
    });

    await saveGlobalDomainPages(newComp.domain, [
      {
        url: `https://${newComp.domain}`,
        path: "/",
        pageType: "homepage",
        discoveredVia: "manual",
      },
    ]);
  } catch (vaultErr) {
    console.warn(
      "[Competitor Create] Global Vault enrollment notice:",
      vaultErr,
    );
  }

  if (orgId) {
    MemoryCache.invalidateTag(`org:${orgId}`);
  }

  memoryCompetitors.unshift(newComp);
  return newComp;
}

export async function deleteCompetitor(
  id: string,
  orgId?: string,
): Promise<boolean> {
  // Capture competitor info before deletion so the global data moat is preserved
  const comp = await getCompetitorById(id, orgId);

  // 1. Data Moat Preservation: Export all tracked pages & changes from this competitor into Global Moat BEFORE cascade deletion
  if (comp?.domain) {
    const cleanDomain = comp.domain
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "")
      .trim()
      .toLowerCase();

    let trackedPages: Array<{
      url: string;
      path: string;
      pageType?: string;
      discoveredVia?: string;
      lastSnapshotHash?: string;
      lastScreenshotUrl?: string;
    }> = [];

    if (db) {
      try {
        const pages = await db.query.competitorPages.findMany({
          where: eq(schema.competitorPages.competitorId, id),
        });
        if (pages && pages.length > 0) {
          trackedPages = pages.map((p) => ({
            url: p.url,
            path: p.path,
            pageType: p.pageType,
            discoveredVia: p.discoveredVia,
            lastSnapshotHash: p.lastSnapshotHash || undefined,
            lastScreenshotUrl: p.lastScreenshotUrl || undefined,
          }));
        }

        // Also ensure any historical changes are mirrored into globalChangeTimeline
        const compChanges = await db.query.changes.findMany({
          where: eq(schema.changes.competitorId, id),
        });
        for (const ch of compChanges) {
          await recordGlobalChange({
            id: `gt-${ch.id}`,
            domain: cleanDomain,
            pageType: (ch.type as any) || "homepage",
            changeType: ch.type,
            title: ch.title,
            beforeSnippet: ch.beforeText || null,
            afterSnippet: ch.afterText || null,
            beforeScreenshotUrl: ch.beforeScreenshotUrl || null,
            afterScreenshotUrl: ch.afterScreenshotUrl || null,
            aiExplanation: ch.aiExplanation,
            impact: (ch.impact as "low" | "medium" | "high") || "medium",
            detectedAt: safeIsoString(ch.detectedAt),
          }).catch(() => {});
        }
      } catch (err) {
        console.warn("[Competitor Delete] Moat pre-export notice:", err);
      }
    }

    const supabase = getSupabaseAdmin();
    if (supabase && trackedPages.length === 0) {
      try {
        const { data: sbPages } = await supabase
          .from("competitor_pages")
          .select("*")
          .eq("competitor_id", id);
        if (sbPages && sbPages.length > 0) {
          trackedPages = sbPages.map((p: any) => ({
            url: p.url,
            path: p.path,
            pageType: p.page_type,
            discoveredVia: p.discovered_via,
            lastSnapshotHash: p.last_snapshot_hash,
            lastScreenshotUrl: p.last_screenshot_url,
          }));
        }
      } catch {}
    }

    // If no pages were captured, ensure at least the root homepage is registered
    if (trackedPages.length === 0) {
      trackedPages = [
        {
          url: `https://${cleanDomain}`,
          path: "/",
          pageType: "homepage",
          discoveredVia: "manual",
        },
      ];
    }

    try {
      await saveGlobalDomainPages(cleanDomain, trackedPages);
      await addGlobalDomain({
        domain: cleanDomain,
        name: comp.name,
        industry: comp.industry,
        isAdminTracked: true,
        status: "active",
      });

      // Also reconcile Shared Vault crawl frequency and freeze if 0 trackers
      try {
        const {
          reconcileDomainCrawlFrequency,
          memoryVaultDomains,
          memoryUserTrackers,
        } = await import("./vault-domain");

        try {
          if (db?.query?.vaultDomains) {
            const vDom = await db.query.vaultDomains.findFirst({
              where: eq(schema.vaultDomains.canonicalDomain, cleanDomain),
            });
            if (vDom) {
              if (orgId) {
                await db
                  .update(schema.userTrackedCompetitors)
                  .set({ removedAt: new Date() })
                  .where(
                    and(
                      eq(schema.userTrackedCompetitors.vaultDomainId, vDom.id),
                      eq(schema.userTrackedCompetitors.orgId, orgId),
                    ),
                  );
              }
              await reconcileDomainCrawlFrequency(vDom.id);
            }
          }
        } catch {}

        const memDom = memoryVaultDomains.get(cleanDomain);
        if (memDom) {
          for (const t of memoryUserTrackers.values()) {
            if (
              t.vaultDomainId === memDom.id &&
              (!orgId || t.orgId === orgId)
            ) {
              t.removedAt = new Date().toISOString();
            }
          }
          await reconcileDomainCrawlFrequency(memDom.id);
        }
      } catch (vaultReconcileErr) {
        console.warn(
          "[Competitor Delete] Vault reconciliation notice:",
          vaultReconcileErr,
        );
      }
    } catch (moatErr) {
      console.warn("[Competitor Delete] Moat preservation notice:", moatErr);
    }
  }

  // 2. Perform tenant deletion (cascades tenant-scoped competitor records)
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      let query = supabase.from("competitors").delete().eq("id", id);
      if (orgId) {
        query = query.eq("org_id", orgId);
      }
      await query;
    } catch (sbErr) {
      console.warn("[Competitor Delete] Supabase notice:", sbErr);
    }
  }

  if (db) {
    try {
      const condition = orgId
        ? and(
            eq(schema.competitors.id, id),
            eq(schema.competitors.orgId, orgId),
          )
        : eq(schema.competitors.id, id);

      await db.delete(schema.competitors).where(condition);
    } catch (err) {
      console.warn("DB delete failed:", err);
    }
  }
  memoryCompetitors = memoryCompetitors.filter((c) => c.id !== id);

  if (orgId) {
    MemoryCache.invalidateTag(`org:${orgId}`);
  }

  return true;
}

export async function toggleCompetitorMonitoring(
  id: string,
  orgId?: string,
): Promise<Competitor | null> {
  const comp = await getCompetitorById(id, orgId);
  if (!comp) return null;

  const nextStatus = comp.status === "active" ? "paused" : "active";
  comp.status = nextStatus;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      let query = supabase
        .from("competitors")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (orgId) {
        query = query.eq("org_id", orgId);
      }
      await query;

      // Synchronize monitoring_jobs status so queue does not starve
      await supabase
        .from("monitoring_jobs")
        .update({ status: nextStatus })
        .eq("competitor_id", id);
    } catch (sbErr) {
      console.warn("[Competitor Toggle] Supabase notice:", sbErr);
    }
  }

  if (db) {
    try {
      const condition = orgId
        ? and(
            eq(schema.competitors.id, id),
            eq(schema.competitors.orgId, orgId),
          )
        : eq(schema.competitors.id, id);

      await db
        .update(schema.competitors)
        .set({ status: nextStatus, updatedAt: new Date() })
        .where(condition);

      // Synchronize monitoring_jobs status in Drizzle
      await db
        .update(schema.monitoringJobs)
        .set({ status: nextStatus })
        .where(eq(schema.monitoringJobs.competitorId, id));
    } catch (err) {
      console.warn("DB update failed:", err);
    }
  }

  memoryCompetitors = memoryCompetitors.map((c) =>
    c.id === id ? { ...c, status: nextStatus } : c,
  );

  const targetOrg = orgId || comp.orgId;
  if (targetOrg) {
    MemoryCache.invalidateTag(`org:${targetOrg}`);
  }

  return comp;
}

export function clearCompetitorsMemory(): void {
  memoryCompetitors = [];
}
