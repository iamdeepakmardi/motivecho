import { db, schema, withDbTimeout } from "@/lib/db";
import { eq, desc, sql } from "drizzle-orm";
import { subDays } from "date-fns";
import { safeIsoString } from "@/lib/utils";
import { MemoryCache } from "@/lib/cache/memory-cache";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  GlobalDomainItem,
  GlobalTimelineItem,
  SEED_GLOBAL_DOMAINS,
  SEED_GLOBAL_TIMELINE,
} from "@/lib/vault/types";

export type { GlobalDomainItem, GlobalTimelineItem };
export { SEED_GLOBAL_DOMAINS, SEED_GLOBAL_TIMELINE };

// Global in-memory mutable store for standalone / fallback runtime
let runtimeDomains = [...SEED_GLOBAL_DOMAINS];
let runtimeTimeline: Record<string, GlobalTimelineItem[]> = { ...SEED_GLOBAL_TIMELINE };

export async function getGlobalDomains(): Promise<GlobalDomainItem[]> {
  // 1. Primary: Supabase PostgREST (HTTPS fetch - fast and non-blocking in Cloudflare Workers)
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { data: rows, error: sbErr } = await supabase
        .from("global_domains")
        .select("*")
        .order("total_changes_count", { ascending: false });

      if (!sbErr && rows && rows.length > 0) {
        return rows.map((r: any) => ({
          id: r.id,
          domain: r.domain,
          name: r.name,
          industry: r.industry,
          logoUrl: r.logo_url,
          isAdminTracked: r.is_admin_tracked,
          trackingSince: safeIsoString(r.tracking_since),
          lastScannedAt: safeIsoString(r.last_scanned_at),
          totalChangesCount: r.total_changes_count ?? 0,
          status: (r.status as "active" | "paused") || "active",
        }));
      }
    } catch (sbErr) {
      console.warn("[VaultService] Supabase global domains query notice:", sbErr);
    }
  }

  // 2. Secondary: Drizzle live query with fail-fast timeout
  if (db) {
    try {
      const rows = await withDbTimeout(
        db.query.globalDomains.findMany({
          orderBy: [desc(schema.globalDomains.totalChangesCount)],
        }),
        2000,
        null,
      );
      if (rows && rows.length > 0) {
        return rows.map((r) => ({
          id: r.id,
          domain: r.domain,
          name: r.name,
          industry: r.industry,
          logoUrl: r.logoUrl,
          isAdminTracked: r.isAdminTracked,
          trackingSince: safeIsoString(r.trackingSince),
          lastScannedAt: safeIsoString(r.lastScannedAt),
          totalChangesCount: r.totalChangesCount,
          status: r.status as "active" | "paused",
        }));
      }
    } catch (err) {
      console.warn("[VaultService] DB query failed, using fallback domains:", err);
    }
  }

  // Ensure totalChangesCount on each domain matches its actual timeline length
  return runtimeDomains.map((d) => ({
    ...d,
    totalChangesCount: runtimeTimeline[d.domain]?.length || 0,
  }));
}

export async function addGlobalDomain(item: Partial<GlobalDomainItem> & { domain: string; name: string }): Promise<GlobalDomainItem> {
  const cleanDomain = item.domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "").trim().toLowerCase();
  const newDomain: GlobalDomainItem = {
    id: `gdom-${cleanDomain.replace(/[^a-zA-Z0-9]/g, "_")}`,
    domain: cleanDomain,
    name: item.name || cleanDomain,
    industry: item.industry || "Technology",
    logoUrl: item.logoUrl || `https://${cleanDomain}/favicon.ico`,
    isAdminTracked: item.isAdminTracked ?? true,
    trackingSince: new Date().toISOString(),
    lastScannedAt: new Date().toISOString(),
    nextScanAt: new Date().toISOString(),
    monitoringFrequency: item.monitoringFrequency || "daily",
    totalChangesCount: runtimeTimeline[cleanDomain]?.length ?? 0,
    status: item.status || "active",
  };

  // 1. Primary: Supabase PostgREST
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase.from("global_domains").upsert(
        {
          id: newDomain.id,
          domain: newDomain.domain,
          name: newDomain.name,
          industry: newDomain.industry,
          logo_url: newDomain.logoUrl,
          is_admin_tracked: newDomain.isAdminTracked,
          tracking_since: newDomain.trackingSince,
          last_scanned_at: newDomain.lastScannedAt,
          status: newDomain.status,
        },
        { onConflict: "domain" },
      );
    } catch (sbErr) {
      console.warn("[VaultService] Supabase domain upsert notice:", sbErr);
    }
  }

  // 2. Secondary: Drizzle live insert
  if (db) {
    try {
      await withDbTimeout(
        db.insert(schema.globalDomains).values({
          id: newDomain.id,
          domain: newDomain.domain,
          name: newDomain.name,
          industry: newDomain.industry,
          logoUrl: newDomain.logoUrl,
          isAdminTracked: newDomain.isAdminTracked,
          trackingSince: new Date(newDomain.trackingSince),
          lastScannedAt: new Date(newDomain.lastScannedAt),
          nextScanAt: new Date(newDomain.nextScanAt || Date.now()),
          monitoringFrequency: newDomain.monitoringFrequency || "daily",
          totalChangesCount: newDomain.totalChangesCount,
          status: newDomain.status,
        }).onConflictDoUpdate({
          target: schema.globalDomains.domain,
          set: {
            name: newDomain.name,
            industry: newDomain.industry,
            status: newDomain.status,
          },
        }),
        2000,
        null,
      );
    } catch (err) {
      console.warn("[VaultService] DB domain insert failed:", err);
    }
  }

  MemoryCache.invalidateTag("vault_domains");

  // Update in-memory
  const existingIdx = runtimeDomains.findIndex(d => d.domain === cleanDomain);
  if (existingIdx >= 0) {
    runtimeDomains[existingIdx] = { ...runtimeDomains[existingIdx], ...newDomain };
  } else {
    runtimeDomains = [newDomain, ...runtimeDomains];
  }

  return newDomain;
}

export async function updateGlobalDomainStatus(domain: string, status: "active" | "paused"): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase.from("global_domains").update({ status }).eq("domain", domain);
    } catch (sbErr) {
      console.warn("[VaultService] Supabase domain status update notice:", sbErr);
    }
  }

  if (db) {
    try {
      await withDbTimeout(
        db.update(schema.globalDomains)
          .set({ status })
          .where(eq(schema.globalDomains.domain, domain)),
        2000,
        null,
      );
    } catch (err) {
      console.warn("[VaultService] DB domain status update failed:", err);
    }
  }

  MemoryCache.invalidateTag("vault_domains");

  const item = runtimeDomains.find(d => d.domain === domain);
  if (item) {
    item.status = status;
    return true;
  }
  return false;
}

export async function deleteGlobalDomain(domain: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase.from("global_domains").delete().eq("domain", domain);
    } catch (sbErr) {
      console.warn("[VaultService] Supabase domain delete notice:", sbErr);
    }
  }

  if (db) {
    try {
      await withDbTimeout(
        db.delete(schema.globalDomains).where(eq(schema.globalDomains.domain, domain)),
        2000,
        null,
      );
    } catch (err) {
      console.warn("[VaultService] DB domain delete failed:", err);
    }
  }
  MemoryCache.invalidateTag("vault_domains");
  runtimeDomains = runtimeDomains.filter(d => d.domain !== domain);
  return true;
}

export async function recordGlobalChange(change: Partial<GlobalTimelineItem> & { domain: string; title: string; aiExplanation: string }): Promise<void> {
  const domain = change.domain.toLowerCase();
  const newChange: GlobalTimelineItem = {
    id: change.id || `gt-${Date.now()}-${domain.replace(/[^a-zA-Z0-9]/g, "_")}`,
    domain: domain,
    pageType: change.pageType || "homepage",
    changeType: change.changeType || "messaging",
    title: change.title,
    beforeSnippet: change.beforeSnippet || null,
    afterSnippet: change.afterSnippet || null,
    beforeScreenshotUrl: change.beforeScreenshotUrl || null,
    afterScreenshotUrl: change.afterScreenshotUrl || null,
    aiExplanation: change.aiExplanation,
    impact: (change.impact as "low" | "medium" | "high") || "medium",
    detectedAt: change.detectedAt || new Date().toISOString(),
  };

  // 1. Primary write to Supabase PostgREST
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase.from("global_change_timeline").upsert(
        {
          id: newChange.id,
          domain: newChange.domain,
          page_type: newChange.pageType,
          change_type: newChange.changeType,
          title: newChange.title,
          before_snippet: newChange.beforeSnippet,
          after_snippet: newChange.afterSnippet,
          before_screenshot_url: newChange.beforeScreenshotUrl,
          after_screenshot_url: newChange.afterScreenshotUrl,
          ai_explanation: newChange.aiExplanation,
          impact: newChange.impact,
          detected_at: newChange.detectedAt,
        },
        { onConflict: "id" },
      );
    } catch (sbErr) {
      console.warn("[VaultService] Supabase timeline insert notice:", sbErr);
    }
  }

  // 2. Secondary write to Drizzle PostgreSQL with onConflictDoNothing to avoid PK collisions
  if (db) {
    try {
      await withDbTimeout(
        db.insert(schema.globalChangeTimeline).values({
          id: newChange.id,
          domain: newChange.domain,
          pageType: newChange.pageType,
          changeType: newChange.changeType,
          title: newChange.title,
          beforeSnippet: newChange.beforeSnippet,
          afterSnippet: newChange.afterSnippet,
          beforeScreenshotUrl: newChange.beforeScreenshotUrl,
          afterScreenshotUrl: newChange.afterScreenshotUrl,
          aiExplanation: newChange.aiExplanation,
          impact: newChange.impact,
          detectedAt: new Date(newChange.detectedAt),
        }).onConflictDoNothing(),
        2000,
        null,
      );
    } catch (err) {
      console.warn("[VaultService] DB insert timeline notice:", err);
    }
  }

  // 3. Atomically recalculate and synchronize domain change counter in PostgreSQL
  if (db) {
    try {
      await withDbTimeout(
        db.update(schema.globalDomains)
          .set({
            totalChangesCount: sql`(SELECT COUNT(*)::int FROM ${schema.globalChangeTimeline} WHERE ${schema.globalChangeTimeline.domain} = ${domain})`,
            lastScannedAt: new Date(),
          })
          .where(eq(schema.globalDomains.domain, domain)),
        2000,
        null,
      );
    } catch (cntErr) {
      console.warn("[VaultService] DB domain counter increment error:", cntErr);
    }
  }

  // 4. Synchronize domain change counter in Supabase PostgREST
  if (supabase) {
    try {
      const { count } = await supabase
        .from("global_change_timeline")
        .select("id", { count: "exact", head: true })
        .eq("domain", domain);

      if (typeof count === "number") {
        await supabase
          .from("global_domains")
          .update({
            total_changes_count: count,
            last_scanned_at: new Date().toISOString(),
          })
          .eq("domain", domain);
      }
    } catch (sbCntErr) {
      console.warn("[VaultService] Supabase counter sync notice:", sbCntErr);
    }
  }

  MemoryCache.invalidateTag("vault_domains");

  // Update runtime memory
  if (!runtimeTimeline[domain]) {
    runtimeTimeline[domain] = [];
  }
  const existingIdx = runtimeTimeline[domain].findIndex(c => c.id === newChange.id);
  if (existingIdx >= 0) {
    runtimeTimeline[domain][existingIdx] = newChange;
  } else {
    runtimeTimeline[domain] = [newChange, ...runtimeTimeline[domain]];
  }

  const dom = runtimeDomains.find(d => d.domain === domain);
  if (dom) {
    dom.totalChangesCount = runtimeTimeline[domain].length;
    dom.lastScannedAt = new Date().toISOString();
  }
}

export async function getDomainTimeline(
  domain: string,
  userJoinDate?: Date | null,
  isVaultUnlocked: boolean = false
): Promise<{
  domainInfo: GlobalDomainItem | null;
  changes: GlobalTimelineItem[];
  totalTrackedChanges: number;
  lockedChangesCount: number;
  isUnlocked: boolean;
}> {
  const cleanDomain = domain.toLowerCase();
  const allDomains = await getGlobalDomains();
  let domainInfo = allDomains.find((d) => d.domain === cleanDomain) || null;

  let rawChanges: GlobalTimelineItem[] = [];
  let loadedFromSupabase = false;

  // 1. Primary: Supabase PostgREST (HTTPS fetch - fast & reliable in edge isolates)
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { data: rows, error: sbErr } = await supabase
        .from("global_change_timeline")
        .select("*")
        .eq("domain", cleanDomain)
        .order("detected_at", { ascending: false });

      if (!sbErr && rows && rows.length > 0) {
        rawChanges = rows.map((r: any) => ({
          id: r.id,
          domain: r.domain,
          pageType: r.page_type || r.pageType,
          changeType: r.change_type || r.changeType,
          title: r.title,
          beforeSnippet: r.before_snippet || r.beforeSnippet,
          afterSnippet: r.after_snippet || r.afterSnippet,
          beforeScreenshotUrl: r.before_screenshot_url || r.beforeScreenshotUrl,
          afterScreenshotUrl: r.after_screenshot_url || r.afterScreenshotUrl,
          aiExplanation: r.ai_explanation || r.aiExplanation,
          impact: (r.impact as "low" | "medium" | "high") || "medium",
          detectedAt: safeIsoString(r.detected_at || r.detectedAt),
        }));
        loadedFromSupabase = true;
      }
    } catch (sbErr) {
      console.warn("[VaultService] Supabase timeline query notice:", sbErr);
    }
  }

  // 2. Secondary: Drizzle live query with fail-fast timeout
  if (!loadedFromSupabase && db) {
    try {
      const rows = await withDbTimeout(
        db.query.globalChangeTimeline.findMany({
          where: eq(schema.globalChangeTimeline.domain, cleanDomain),
          orderBy: [desc(schema.globalChangeTimeline.detectedAt)],
        }),
        2000,
        [],
      );

      if (rows && rows.length > 0) {
        rawChanges = rows.map((r) => ({
          id: r.id,
          domain: r.domain,
          pageType: r.pageType,
          changeType: r.changeType,
          title: r.title,
          beforeSnippet: r.beforeSnippet,
          afterSnippet: r.afterSnippet,
          beforeScreenshotUrl: r.beforeScreenshotUrl,
          afterScreenshotUrl: r.afterScreenshotUrl,
          aiExplanation: r.aiExplanation,
          impact: r.impact as "low" | "medium" | "high",
          detectedAt: safeIsoString(r.detectedAt),
        }));
      }
    } catch (err) {
      console.warn("[VaultService] Failed to load DB timeline:", err);
    }
  }

  if (rawChanges.length === 0 && runtimeTimeline[cleanDomain]) {
    rawChanges = [...runtimeTimeline[cleanDomain]];
  }

  // Ensure domainInfo count precisely reflects the actual total changes in the archive
  if (domainInfo) {
    domainInfo = {
      ...domainInfo,
      totalChangesCount: rawChanges.length,
    };
  }

  // Determine cutoff date for gating (1 year for Vault Pro)
  const oneYearAgo = subDays(new Date(), 365);

  let lockedCount = 0;
  const processedChanges = rawChanges.map((change, index) => {
    const changeDate = new Date(change.detectedAt);

    if (isVaultUnlocked) {
      // Vault Pro subscribers get retroactive history up to 365 days
      const isWithin365Days = changeDate >= oneYearAgo;
      if (!isWithin365Days) {
        lockedCount++;
        return {
          ...change,
          isLocked: true,
          aiExplanation: "Historical change archived beyond 365-day Vault Pro retention window.",
          beforeSnippet: null,
          afterSnippet: null,
          beforeScreenshotUrl: null,
          afterScreenshotUrl: null,
        };
      }
      return { ...change, isLocked: false };
    }

    // Free users:
    // When monitoring a specific competitor, changes before user tracking started are locked
    // When previewing the public vault directory without tracking, strictly the first 2 are free preview
    const isFreeVisible = userJoinDate
      ? changeDate >= userJoinDate
      : index < 2;

    if (!isFreeVisible) {
      lockedCount++;
      return {
        ...change,
        isLocked: true,
        // Server-side sanitize AI explanation to prevent paywall leakage via DevTools / network inspection
        aiExplanation: "Historical competitive change captured by 24/7 Radar Vault prior to tracking date. Upgrade to Vault Pro to unlock complete AI dossier, visual snapshots, and diffs.",
        beforeSnippet: null,
        afterSnippet: null,
        beforeScreenshotUrl: null,
        afterScreenshotUrl: null,
      };
    }

    return { ...change, isLocked: false };
  });

  return {
    domainInfo,
    changes: processedChanges,
    totalTrackedChanges: rawChanges.length,
    lockedChangesCount: lockedCount,
    isUnlocked: isVaultUnlocked,
  };
}

export async function recordGlobalSnapshot(params: {
  domain: string;
  pageType: string;
  url: string;
  rawHtmlHash: string;
  screenshotUrl?: string | null;
  textSnippet?: string | null;
}): Promise<void> {
  const domain = params.domain.toLowerCase();
  const id = `gsnap-${Date.now()}-${domain.replace(/[^a-zA-Z0-9]/g, "_")}`;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase.from("global_snapshots").insert({
        id,
        domain,
        page_type: params.pageType,
        url: params.url,
        raw_html_hash: params.rawHtmlHash,
        screenshot_url: params.screenshotUrl || null,
        text_snippet: params.textSnippet ? params.textSnippet.slice(0, 8000) : null,
        scanned_at: new Date().toISOString(),
      });
    } catch (sbErr) {
      console.warn("[VaultService] Supabase global snapshot notice:", sbErr);
    }
  }

  if (db) {
    try {
      await withDbTimeout(
        db.insert(schema.globalSnapshots).values({
          id,
          domain,
          pageType: params.pageType,
          url: params.url,
          rawHtmlHash: params.rawHtmlHash,
          screenshotUrl: params.screenshotUrl || null,
          textSnippet: params.textSnippet ? params.textSnippet.slice(0, 8000) : null,
          scannedAt: new Date(),
        }),
        2000,
        null,
      );
    } catch (err) {
      console.warn("[VaultService] DB global snapshot notice:", err);
    }
  }
}

export async function saveGlobalDomainPages(
  domain: string,
  pages: Array<{
    url: string;
    path: string;
    pageType?: string;
    discoveredVia?: string;
    lastSnapshotHash?: string;
    lastScreenshotUrl?: string;
  }>,
): Promise<void> {
  const cleanDomain = domain.toLowerCase();
  if (pages.length === 0) return;

  const records = pages.map((p) => {
    const cleanPathSlug =
      p.path === "/" || !p.path
        ? "root"
        : p.path.replace(/^\//, "").replace(/[^a-zA-Z0-9]/g, "_") || "root";
    return {
      id: `gpage-${cleanDomain.replace(/[^a-zA-Z0-9]/g, "_")}-${cleanPathSlug}`,
      domain: cleanDomain,
      url: p.url,
      path: p.path || "/",
      pageType: p.pageType || "homepage",
      discoveredVia: p.discoveredVia || "sitemap",
      lastSnapshotHash: p.lastSnapshotHash || null,
      lastScreenshotUrl: p.lastScreenshotUrl || null,
      status: "active" as const,
      lastCrawledAt: new Date(),
    };
  });

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase.from("global_domain_pages").upsert(
        records.map((r) => ({
          id: r.id,
          domain: r.domain,
          url: r.url,
          path: r.path,
          page_type: r.pageType,
          discovered_via: r.discoveredVia,
          last_snapshot_hash: r.lastSnapshotHash,
          last_screenshot_url: r.lastScreenshotUrl,
          status: r.status,
          last_crawled_at: r.lastCrawledAt.toISOString(),
        })),
        { onConflict: "id" },
      );
    } catch (sbErr) {
      console.warn("[VaultService] Supabase global_domain_pages notice:", sbErr);
    }
  }

  if (db) {
    try {
      for (const rec of records) {
        await withDbTimeout(
          db
            .insert(schema.globalDomainPages)
            .values(rec)
            .onConflictDoUpdate({
              target: schema.globalDomainPages.id,
              set: {
                url: rec.url,
                path: rec.path,
                pageType: rec.pageType,
                lastSnapshotHash: rec.lastSnapshotHash,
                lastScreenshotUrl: rec.lastScreenshotUrl,
                lastCrawledAt: rec.lastCrawledAt,
              },
            }),
          2000,
          null,
        );
      }
    } catch (err) {
      console.warn("[VaultService] DB globalDomainPages notice:", err);
    }
  }
}

