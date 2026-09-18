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
let runtimeTimeline: Record<string, GlobalTimelineItem[]> = {
  ...SEED_GLOBAL_TIMELINE,
};

export async function getGlobalDomains(): Promise<GlobalDomainItem[]> {
  // 1. Primary: Supabase PostgREST (HTTPS fetch - fast and non-blocking in Cloudflare Workers)
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { data: rows, error: sbErr } = await supabase
        .from("global_domains")
        .select("*")
        .order("total_changes_count", { ascending: false });

      if (!sbErr && rows) {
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
      console.warn(
        "[VaultService] Supabase global domains query notice:",
        sbErr,
      );
    }
  }

  // 2. Secondary: Drizzle live query with fail-fast timeout
  if (db?.query?.globalDomains) {
    try {
      const rows = await withDbTimeout(
        db.query.globalDomains.findMany({
          orderBy: [desc(schema.globalDomains.totalChangesCount)],
        }),
        2000,
        null,
      );
      if (rows) {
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
      console.warn(
        "[VaultService] DB query failed, using fallback domains:",
        err,
      );
    }
  }

  // Ensure totalChangesCount on each domain matches its actual timeline length
  return runtimeDomains.map((d) => ({
    ...d,
    totalChangesCount: runtimeTimeline[d.domain]?.length || 0,
  }));
}

export async function addGlobalDomain(
  item: Partial<GlobalDomainItem> & { domain: string; name: string },
): Promise<GlobalDomainItem> {
  const cleanDomain = item.domain
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .trim()
    .toLowerCase();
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
  if (db?.insert) {
    try {
      await withDbTimeout(
        db
          .insert(schema.globalDomains)
          .values({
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
          })
          .onConflictDoUpdate({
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
  const existingIdx = runtimeDomains.findIndex((d) => d.domain === cleanDomain);
  if (existingIdx >= 0) {
    runtimeDomains[existingIdx] = {
      ...runtimeDomains[existingIdx],
      ...newDomain,
    };
  } else {
    runtimeDomains = [newDomain, ...runtimeDomains];
  }

  return newDomain;
}

export async function updateGlobalDomainStatus(
  domain: string,
  status: "active" | "paused",
): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase
        .from("global_domains")
        .update({ status })
        .eq("domain", domain);
    } catch (sbErr) {
      console.warn(
        "[VaultService] Supabase domain status update notice:",
        sbErr,
      );
    }
  }

  if (db?.update) {
    try {
      await withDbTimeout(
        db
          .update(schema.globalDomains)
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

  const item = runtimeDomains.find((d) => d.domain === domain);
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

  if (db?.delete) {
    try {
      await withDbTimeout(
        db
          .delete(schema.globalDomains)
          .where(eq(schema.globalDomains.domain, domain)),
        2000,
        null,
      );
    } catch (err) {
      console.warn("[VaultService] DB domain delete failed:", err);
    }
  }
  MemoryCache.invalidateTag("vault_domains");
  runtimeDomains = runtimeDomains.filter((d) => d.domain !== domain);
  return true;
}

export async function recordGlobalChange(
  change: Partial<GlobalTimelineItem> & {
    domain: string;
    title: string;
    aiExplanation: string;
  },
): Promise<void> {
  const domain = change.domain.toLowerCase();
  const newChange: GlobalTimelineItem = {
    id:
      change.id ||
      `gt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${domain.replace(/[^a-zA-Z0-9]/g, "_")}`,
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
  if (db?.insert) {
    try {
      await withDbTimeout(
        db
          .insert(schema.globalChangeTimeline)
          .values({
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
          })
          .onConflictDoNothing(),
        2000,
        null,
      );
    } catch (err) {
      console.warn("[VaultService] DB insert timeline notice:", err);
    }
  }

  // 3. Atomically recalculate and synchronize domain change counter in PostgreSQL
  if (db?.update) {
    try {
      await withDbTimeout(
        db
          .update(schema.globalDomains)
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
  const existingIdx = runtimeTimeline[domain].findIndex(
    (c) => c.id === newChange.id,
  );
  if (existingIdx >= 0) {
    runtimeTimeline[domain][existingIdx] = newChange;
  } else {
    runtimeTimeline[domain] = [newChange, ...runtimeTimeline[domain]];
  }

  const dom = runtimeDomains.find((d) => d.domain === domain);
  if (dom) {
    dom.totalChangesCount = runtimeTimeline[domain].length;
    dom.lastScannedAt = new Date().toISOString();
  }
}

export async function getDomainTimeline(
  domain: string,
  userJoinDate?: Date | null,
  isVaultUnlocked: boolean = false,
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

      if (!sbErr && rows) {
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
  if (!loadedFromSupabase && db?.query?.globalChangeTimeline) {
    try {
      const rows = await withDbTimeout(
        db.query.globalChangeTimeline.findMany({
          where: eq(schema.globalChangeTimeline.domain, cleanDomain),
          orderBy: [desc(schema.globalChangeTimeline.detectedAt)],
        }),
        2000,
        [],
      );

      if (rows) {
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

  // Ensure rawChanges are strictly sorted newest first (descending)
  rawChanges.sort(
    (a, b) =>
      new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
  );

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
          aiExplanation:
            "Historical change archived beyond 365-day Vault Pro retention window.",
          beforeSnippet: null,
          afterSnippet: null,
          beforeScreenshotUrl: null,
          afterScreenshotUrl: null,
        };
      }
      return { ...change, isLocked: false };
    }

    // Free users:
    // When monitoring a specific competitor: the latest change (index === 0) is unlocked so they always see the latest image/change,
    // while older historical changes before tracking date are locked.
    // When previewing the public vault directory without tracking, strictly the first 2 are free preview.
    const isFreeVisible = userJoinDate
      ? index === 0 || changeDate >= userJoinDate
      : index < 2;

    if (!isFreeVisible) {
      lockedCount++;
      return {
        ...change,
        isLocked: true,
        // Server-side sanitize AI explanation to prevent paywall leakage via DevTools / network inspection
        aiExplanation:
          "Historical competitive change captured by 24/7 Radar Vault prior to tracking date. Upgrade to Vault Pro to unlock complete AI dossier, visual snapshots, and diffs.",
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
        text_snippet: params.textSnippet
          ? params.textSnippet.slice(0, 8000)
          : null,
        scanned_at: new Date().toISOString(),
      });
    } catch (sbErr) {
      console.warn("[VaultService] Supabase global snapshot notice:", sbErr);
    }
  }

  if (db?.insert) {
    try {
      await withDbTimeout(
        db
          .insert(schema.globalSnapshots)
          .values({
            id,
            domain,
            pageType: params.pageType,
            url: params.url,
            rawHtmlHash: params.rawHtmlHash,
            screenshotUrl: params.screenshotUrl || null,
            textSnippet: params.textSnippet
              ? params.textSnippet.slice(0, 8000)
              : null,
            scannedAt: new Date(),
          })
          .onConflictDoNothing(),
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
    lastSnapshotHash?: string | null;
    lastScreenshotUrl?: string | null;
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
      console.warn(
        "[VaultService] Supabase global_domain_pages notice:",
        sbErr,
      );
    }
  }

  if (db?.insert) {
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

  // Update in-memory fallback
  if (!runtimePages[cleanDomain]) {
    runtimePages[cleanDomain] = [];
  }
  for (const rec of records) {
    const item: GlobalDomainPageItem = {
      id: rec.id,
      domain: rec.domain,
      url: rec.url,
      path: rec.path,
      pageType: rec.pageType,
      discoveredVia: rec.discoveredVia as any,
      lastCrawledAt: rec.lastCrawledAt.toISOString(),
      lastSnapshotHash: rec.lastSnapshotHash,
      lastScreenshotUrl: rec.lastScreenshotUrl,
      status: rec.status,
    };
    const existing = runtimePages[cleanDomain].findIndex(
      (p) => p.id === rec.id || p.path === rec.path,
    );
    if (existing >= 0) {
      runtimePages[cleanDomain][existing] = item;
    } else {
      runtimePages[cleanDomain].push(item);
    }
  }
}

export interface GlobalDomainPageItem {
  id: string;
  domain: string;
  url: string;
  path: string;
  pageType: string;
  discoveredVia: "sitemap" | "navigation" | "manual";
  lastCrawledAt: string | null;
  lastSnapshotHash?: string | null;
  lastScreenshotUrl?: string | null;
  status: "active" | "paused";
  createdAt?: string;
}

let runtimePages: Record<string, GlobalDomainPageItem[]> = {};

export async function getGlobalDomainPages(
  domain: string,
): Promise<GlobalDomainPageItem[]> {
  const cleanDomain = domain.toLowerCase().trim();

  // 1. Supabase PostgREST
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { data: rows, error: sbErr } = await supabase
        .from("global_domain_pages")
        .select("*")
        .eq("domain", cleanDomain)
        .order("last_crawled_at", { ascending: false });

      if (!sbErr && rows) {
        return rows.map((r: any) => ({
          id: r.id,
          domain: r.domain,
          url: r.url,
          path: r.path,
          pageType: r.page_type || "homepage",
          discoveredVia: (r.discovered_via as any) || "sitemap",
          lastCrawledAt: safeIsoString(r.last_crawled_at),
          lastSnapshotHash: r.last_snapshot_hash,
          lastScreenshotUrl: r.last_screenshot_url,
          status: (r.status as "active" | "paused") || "active",
          createdAt: safeIsoString(r.created_at),
        }));
      }
    } catch (sbErr) {
      console.warn(
        "[VaultService] Supabase global_domain_pages query notice:",
        sbErr,
      );
    }
  }

  // 2. Drizzle DB
  if (db?.query?.globalDomainPages) {
    try {
      const rows = await withDbTimeout(
        db.query.globalDomainPages.findMany({
          where: eq(schema.globalDomainPages.domain, cleanDomain),
          orderBy: [desc(schema.globalDomainPages.lastCrawledAt)],
        }),
        2000,
        [],
      );
      if (rows) {
        return rows.map((r) => ({
          id: r.id,
          domain: r.domain,
          url: r.url,
          path: r.path,
          pageType: r.pageType,
          discoveredVia: r.discoveredVia as any,
          lastCrawledAt: safeIsoString(r.lastCrawledAt),
          lastSnapshotHash: r.lastSnapshotHash,
          lastScreenshotUrl: r.lastScreenshotUrl,
          status: r.status as any,
          createdAt: safeIsoString(r.createdAt),
        }));
      }
    } catch (err) {
      console.warn("[VaultService] DB globalDomainPages query fallback:", err);
    }
  }

  // 3. Fallback memory store
  if (runtimePages[cleanDomain] && runtimePages[cleanDomain].length > 0) {
    return runtimePages[cleanDomain];
  }

  // Default initial root page
  const defaultPage: GlobalDomainPageItem = {
    id: `gpage-${cleanDomain.replace(/[^a-zA-Z0-9]/g, "_")}-root`,
    domain: cleanDomain,
    url: `https://${cleanDomain}`,
    path: "/",
    pageType: "homepage",
    discoveredVia: "manual",
    lastCrawledAt: null,
    status: "active",
  };
  return [defaultPage];
}

export async function getLatestVaultScreenshot(
  domain: string,
): Promise<string | null> {
  const cleanDomain = domain
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .toLowerCase()
    .trim();

  // 1. Check Supabase PostgREST for global_domain_pages with screenshot
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { data: pageRows } = await supabase
        .from("global_domain_pages")
        .select("last_screenshot_url")
        .eq("domain", cleanDomain)
        .not("last_screenshot_url", "is", null)
        .order("last_crawled_at", { ascending: false })
        .limit(1);

      if (pageRows && pageRows[0]?.last_screenshot_url) {
        return pageRows[0].last_screenshot_url;
      }

      // Check global_change_timeline for screenshots
      const { data: timelineRows } = await supabase
        .from("global_change_timeline")
        .select("after_screenshot_url, before_screenshot_url")
        .eq("domain", cleanDomain)
        .order("detected_at", { ascending: false })
        .limit(3);

      if (timelineRows && timelineRows.length > 0) {
        for (const row of timelineRows) {
          if (row.after_screenshot_url) return row.after_screenshot_url;
          if (row.before_screenshot_url) return row.before_screenshot_url;
        }
      }
    } catch (sbErr) {
      console.warn(
        "[VaultService] Supabase getLatestVaultScreenshot notice:",
        sbErr,
      );
    }
  }

  // 2. Check Drizzle DB
  if (db?.query?.globalDomainPages) {
    try {
      const page = await withDbTimeout(
        db.query.globalDomainPages.findFirst({
          where: eq(schema.globalDomainPages.domain, cleanDomain),
          orderBy: [desc(schema.globalDomainPages.lastCrawledAt)],
        }),
        2000,
        null,
      );
      if (page?.lastScreenshotUrl) {
        return page.lastScreenshotUrl;
      }
    } catch {}
  }

  if (db?.query?.globalChangeTimeline) {
    try {
      const change = await withDbTimeout(
        db.query.globalChangeTimeline.findFirst({
          where: eq(schema.globalChangeTimeline.domain, cleanDomain),
          orderBy: [desc(schema.globalChangeTimeline.detectedAt)],
        }),
        2000,
        null,
      );
      if (change?.afterScreenshotUrl) return change.afterScreenshotUrl;
      if (change?.beforeScreenshotUrl) return change.beforeScreenshotUrl;
    } catch {}
  }

  // 3. Check in-memory / seed timeline
  if (runtimeTimeline[cleanDomain]?.length) {
    for (const change of runtimeTimeline[cleanDomain]) {
      if (change.afterScreenshotUrl) return change.afterScreenshotUrl;
      if (change.beforeScreenshotUrl) return change.beforeScreenshotUrl;
    }
  }

  // 4. Check runtimePages
  if (runtimePages[cleanDomain]?.length) {
    for (const page of runtimePages[cleanDomain]) {
      if (page.lastScreenshotUrl) return page.lastScreenshotUrl;
    }
  }

  // 5. Check Shared Vault Architecture pages (vault_pages)
  try {
    const { memoryVaultPages, memoryVaultDomains } = await import("./vault-domain");
    const vDom = memoryVaultDomains.get(cleanDomain);
    if (vDom) {
      const vPages = memoryVaultPages.get(vDom.id) || [];
      for (const vp of vPages) {
        if (vp.lastScreenshotUrl) return vp.lastScreenshotUrl;
      }
    }
  } catch {}

  if (db?.query?.vaultPages) {
    try {
      const vDom = await db.query.vaultDomains.findFirst({
        where: eq(schema.vaultDomains.canonicalDomain, cleanDomain),
      });
      if (vDom) {
        const vPage = await db.query.vaultPages.findFirst({
          where: eq(schema.vaultPages.vaultDomainId, vDom.id),
          orderBy: [desc(schema.vaultPages.lastCrawledAt)],
        });
        if (vPage?.lastScreenshotUrl) return vPage.lastScreenshotUrl;
      }
    } catch {}
  }

  return null;
}

export async function addGlobalDomainPage(
  domain: string,
  page: {
    path: string;
    url?: string;
    pageType?: string;
    discoveredVia?: string;
  },
): Promise<GlobalDomainPageItem> {
  const cleanDomain = domain.toLowerCase().trim();
  const rawPath = page.path.startsWith("/") ? page.path : `/${page.path}`;
  const fullUrl =
    page.url || `https://${cleanDomain}${rawPath === "/" ? "" : rawPath}`;
  const pathSlug =
    rawPath === "/"
      ? "root"
      : rawPath.replace(/^\//, "").replace(/[^a-zA-Z0-9]/g, "_") || "root";
  const id = `gpage-${cleanDomain.replace(/[^a-zA-Z0-9]/g, "_")}-${pathSlug}`;

  const newPage: GlobalDomainPageItem = {
    id,
    domain: cleanDomain,
    url: fullUrl,
    path: rawPath,
    pageType: page.pageType || "other",
    discoveredVia: (page.discoveredVia as any) || "manual",
    lastCrawledAt: null,
    status: "active",
    createdAt: new Date().toISOString(),
  };

  await saveGlobalDomainPages(cleanDomain, [newPage]);
  return newPage;
}

export async function deleteGlobalDomainPage(
  domain: string,
  pageId: string,
): Promise<boolean> {
  const cleanDomain = domain.toLowerCase().trim();

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase.from("global_domain_pages").delete().eq("id", pageId);
    } catch (err) {
      console.warn(
        "[VaultService] Supabase delete global_domain_pages notice:",
        err,
      );
    }
  }

  if (db?.delete) {
    try {
      await withDbTimeout(
        db
          .delete(schema.globalDomainPages)
          .where(eq(schema.globalDomainPages.id, pageId)),
        2000,
        null,
      );
    } catch (err) {
      console.warn("[VaultService] DB delete globalDomainPages notice:", err);
    }
  }

  if (runtimePages[cleanDomain]) {
    runtimePages[cleanDomain] = runtimePages[cleanDomain].filter(
      (p) => p.id !== pageId,
    );
  }

  return true;
}

export async function syncGlobalDomainSitemap(
  domain: string,
  customSitemapUrl?: string,
): Promise<{
  domain: string;
  routes: Array<{
    url: string;
    path: string;
    pageType: string;
    discoveredVia: string;
    priority: number;
  }>;
  count: number;
}> {
  const cleanDomain = domain.toLowerCase().trim();
  const { discoverCompetitorRoutes } =
    await import("@/lib/services/crawler/sitemap");

  const discoveredRoutes = await discoverCompetitorRoutes(
    cleanDomain,
    25,
    customSitemapUrl,
  );

  if (discoveredRoutes.length > 0) {
    await saveGlobalDomainPages(
      cleanDomain,
      discoveredRoutes.map((r) => ({
        url: r.url,
        path: r.path,
        pageType: r.pageType,
        discoveredVia: r.discoveredVia,
      })),
    );
  }

  return {
    domain: cleanDomain,
    routes: discoveredRoutes,
    count: discoveredRoutes.length,
  };
}

export async function syncGlobalDomainPage(
  domain: string,
  pageUrlOrPath: string,
  pageType?: string,
): Promise<{
  success: boolean;
  domain: string;
  url: string;
  path: string;
  pageType: string;
  hasChange: boolean;
  isInitialBaseline?: boolean;
  durationMs: number;
  changeTitle?: string;
  screenshotUrl?: string;
}> {
  const cleanDomain = domain.toLowerCase().trim();
  const path = pageUrlOrPath.startsWith("http")
    ? new URL(pageUrlOrPath).pathname
    : pageUrlOrPath.startsWith("/")
      ? pageUrlOrPath
      : `/${pageUrlOrPath}`;
  const targetUrl = pageUrlOrPath.startsWith("http")
    ? pageUrlOrPath
    : `https://${cleanDomain}${path === "/" ? "" : path}`;

  const determinedPageType = (pageType ||
    (path === "/" ? "homepage" : "other")) as any;
  const { runCompetitorCrawl } = await import("@/lib/services/crawler/engine");

  const result = await runCompetitorCrawl({
    competitorId: `vault-${cleanDomain.replace(/[^a-zA-Z0-9]/g, "_")}`,
    competitorName: cleanDomain,
    domain: cleanDomain,
    url: targetUrl,
    path: path,
    pageType: determinedPageType,
    forceScreenshot: false,
  });

  // Update page timestamp & snapshot hash in globalDomainPages
  const pathSlug =
    path === "/"
      ? "root"
      : path.replace(/^\//, "").replace(/[^a-zA-Z0-9]/g, "_") || "root";
  const pageId = `gpage-${cleanDomain.replace(/[^a-zA-Z0-9]/g, "_")}-${pathSlug}`;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase
        .from("global_domain_pages")
        .update({
          last_crawled_at: new Date().toISOString(),
          last_snapshot_hash: result.sha256Hash,
          last_screenshot_url: result.screenshotUrl || null,
        })
        .eq("id", pageId);
    } catch {}
  }

  if (db?.update) {
    try {
      await withDbTimeout(
        db
          .update(schema.globalDomainPages)
          .set({
            lastCrawledAt: new Date(),
            lastSnapshotHash: result.sha256Hash,
            lastScreenshotUrl: result.screenshotUrl || null,
          })
          .where(eq(schema.globalDomainPages.id, pageId)),
        2000,
        null,
      );
    } catch {}
  }

  return {
    success: true,
    domain: cleanDomain,
    url: targetUrl,
    path,
    pageType: determinedPageType,
    hasChange: Boolean(result.hasChange),
    isInitialBaseline: Boolean(result.isInitialBaseline),
    durationMs: result.durationMs,
    changeTitle: result.change?.title,
    screenshotUrl: result.screenshotUrl,
  };
}

export async function syncGlobalDomainAllPages(
  domain: string,
  maxPages = 8,
): Promise<{
  domain: string;
  totalPages: number;
  crawledCount: number;
  changesFound: number;
  results: Array<{
    path: string;
    hasChange: boolean;
    durationMs: number;
    changeTitle?: string;
  }>;
}> {
  const cleanDomain = domain.toLowerCase().trim();
  const pages = await getGlobalDomainPages(cleanDomain);
  const targetPages = pages
    .filter((p) => p.status === "active")
    .slice(0, maxPages);

  const results: Array<{
    path: string;
    hasChange: boolean;
    durationMs: number;
    changeTitle?: string;
  }> = [];

  let changesFound = 0;

  // Crawl in sequential or small-batch order to avoid worker timeouts
  for (const page of targetPages) {
    try {
      const res = await syncGlobalDomainPage(
        cleanDomain,
        page.url || page.path,
        page.pageType,
      );
      results.push({
        path: page.path,
        hasChange: res.hasChange,
        durationMs: res.durationMs,
        changeTitle: res.changeTitle,
      });
      if (res.hasChange) changesFound++;
    } catch (crawlErr) {
      console.warn(
        `[VaultService] Error crawling page ${page.path} for ${cleanDomain}:`,
        crawlErr,
      );
      results.push({
        path: page.path,
        hasChange: false,
        durationMs: 0,
      });
    }
  }

  // Update domain scan timestamp
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase
        .from("global_domains")
        .update({ last_scanned_at: new Date().toISOString() })
        .eq("domain", cleanDomain);
    } catch {}
  }

  if (db?.update) {
    try {
      await withDbTimeout(
        db
          .update(schema.globalDomains)
          .set({ lastScannedAt: new Date() })
          .where(eq(schema.globalDomains.domain, cleanDomain)),
        2000,
        null,
      );
    } catch {}
  }

  return {
    domain: cleanDomain,
    totalPages: pages.length,
    crawledCount: results.length,
    changesFound,
    results,
  };
}

export async function getGlobalDomainDetails(domain: string): Promise<{
  domainInfo: GlobalDomainItem | null;
  pages: GlobalDomainPageItem[];
  changes: GlobalTimelineItem[];
  snapshots: Array<{
    id: string;
    pageType: string;
    url: string;
    rawHtmlHash: string;
    screenshotUrl?: string | null;
    scannedAt: string;
  }>;
  stats: {
    totalPages: number;
    activePages: number;
    totalChanges: number;
    lastScannedAt: string | null;
  };
}> {
  const cleanDomain = domain.toLowerCase().trim();
  const allDomains = await getGlobalDomains();
  const domainInfo = allDomains.find((d) => d.domain === cleanDomain) || null;

  // Admin gets all changes unmasked (no paywall locking for admin console)
  const timelineRes = await getDomainTimeline(cleanDomain, null, true);
  const pages = await getGlobalDomainPages(cleanDomain);

  let snapshots: any[] = [];
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { data: snaps, error: snapErr } = await supabase
        .from("global_snapshots")
        .select("id, page_type, url, raw_html_hash, screenshot_url, scanned_at")
        .eq("domain", cleanDomain)
        .order("scanned_at", { ascending: false })
        .limit(15);
      if (!snapErr && snaps) {
        snapshots = snaps.map((s: any) => ({
          id: s.id,
          pageType: s.page_type,
          url: s.url,
          rawHtmlHash: s.raw_html_hash,
          screenshotUrl: s.screenshot_url,
          scannedAt: safeIsoString(s.scanned_at),
        }));
      }
    } catch {}
  }

  if (snapshots.length === 0 && db?.query?.globalSnapshots) {
    try {
      const snaps = await withDbTimeout(
        db.query.globalSnapshots.findMany({
          where: eq(schema.globalSnapshots.domain, cleanDomain),
          orderBy: [desc(schema.globalSnapshots.scannedAt)],
          limit: 15,
        }),
        2000,
        [],
      );
      if (snaps) {
        snapshots = snaps.map((s) => ({
          id: s.id,
          pageType: s.pageType,
          url: s.url,
          rawHtmlHash: s.rawHtmlHash,
          screenshotUrl: s.screenshotUrl,
          scannedAt: safeIsoString(s.scannedAt),
        }));
      }
    } catch {}
  }

  return {
    domainInfo,
    pages,
    changes: timelineRes.changes.map((c) => ({ ...c, isLocked: false })),
    snapshots,
    stats: {
      totalPages: pages.length,
      activePages: pages.filter((p) => p.status === "active").length,
      totalChanges: timelineRes.totalTrackedChanges,
      lastScannedAt: domainInfo?.lastScannedAt || null,
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Intelligence Stream: global changes across ALL domains (Admin only)
// ─────────────────────────────────────────────────────────────────────────────

export async function getGlobalRecentChanges(params: {
  limit?: number;
  impact?: "high" | "medium" | "low" | "all";
  changeType?: string;
  search?: string;
}): Promise<{ changes: GlobalTimelineItem[]; total: number }> {
  const limit = params.limit || 50;
  const supabase = getSupabaseAdmin();

  if (supabase) {
    try {
      let query = supabase
        .from("global_change_timeline")
        .select("*", { count: "exact" })
        .order("detected_at", { ascending: false })
        .limit(limit);

      if (params.impact && params.impact !== "all") {
        query = query.eq("impact", params.impact);
      }
      if (params.changeType && params.changeType !== "all") {
        query = query.ilike("change_type", `%${params.changeType}%`);
      }
      if (params.search) {
        const term = `%${params.search}%`;
        query = query.or(
          `title.ilike.${term},domain.ilike.${term},ai_explanation.ilike.${term}`,
        );
      }

      const { data: rows, error, count } = await query;
      if (!error && rows) {
        const changes: GlobalTimelineItem[] = rows.map((r: any) => ({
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
        return { changes, total: count ?? changes.length };
      }
    } catch (err) {
      console.warn(
        "[VaultService] getGlobalRecentChanges Supabase notice:",
        err,
      );
    }
  }

  // Drizzle fallback
  if (db?.query?.globalChangeTimeline) {
    try {
      const rows = await withDbTimeout(
        db.query.globalChangeTimeline.findMany({
          orderBy: [desc(schema.globalChangeTimeline.detectedAt)],
          limit,
        }),
        3000,
        [],
      );
      if (rows) {
        let results = rows.map((r) => ({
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

        if (params.impact && params.impact !== "all") {
          results = results.filter((c) => c.impact === params.impact);
        }
        if (params.changeType && params.changeType !== "all") {
          results = results.filter((c) =>
            c.changeType
              ?.toLowerCase()
              .includes(params.changeType!.toLowerCase()),
          );
        }
        if (params.search) {
          const q = params.search.toLowerCase();
          results = results.filter(
            (c) =>
              c.title?.toLowerCase().includes(q) ||
              c.domain?.toLowerCase().includes(q) ||
              c.aiExplanation?.toLowerCase().includes(q),
          );
        }
        return { changes: results, total: results.length };
      }
    } catch (err) {
      console.warn("[VaultService] getGlobalRecentChanges DB notice:", err);
    }
  }

  // Runtime in-memory fallback: flatten all domain timelines
  let allChanges: GlobalTimelineItem[] = Object.values(runtimeTimeline).flat();
  allChanges.sort(
    (a, b) =>
      new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
  );

  if (params.impact && params.impact !== "all") {
    allChanges = allChanges.filter((c) => c.impact === params.impact);
  }
  if (params.changeType && params.changeType !== "all") {
    allChanges = allChanges.filter((c) =>
      c.changeType?.toLowerCase().includes(params.changeType!.toLowerCase()),
    );
  }
  if (params.search) {
    const q = params.search.toLowerCase();
    allChanges = allChanges.filter(
      (c) =>
        c.title?.toLowerCase().includes(q) ||
        c.domain?.toLowerCase().includes(q) ||
        c.aiExplanation?.toLowerCase().includes(q),
    );
  }

  const sliced = allChanges.slice(0, limit);
  return { changes: sliced, total: allChanges.length };
}

// ─────────────────────────────────────────────────────────────────────────────
// Crawler Health: aggregate per-domain scan recency for the Telemetry page
// ─────────────────────────────────────────────────────────────────────────────

export async function getVaultCrawlerHealth(): Promise<{
  workerUrl: string;
  queueName: string;
  cronSchedule: string;
  workerStatus: "active" | "degraded" | "unknown";
  queueStatus: "healthy" | "degraded" | "unknown";
  crawlLogs: Array<{
    domain: string;
    lastScannedAt: string | null;
    status: "success" | "pending" | "failed";
    totalChanges: number;
  }>;
  stats: {
    totalDomains: number;
    freshDomains: number;
    staleDomains: number;
    crawlSuccessRate: number;
  };
}> {
  const workerUrl =
    process.env.INTERNAL_CRAWLER_URL ||
    "https://motivecho-crawler.deepakmardi22.workers.dev";
  const queueName = "crawl-jobs-queue";
  const cronSchedule = "0 * * * *";

  // Fetch all domains to build crawl logs
  const domains = await getGlobalDomains();

  const now = Date.now();
  const twoHoursMs = 2 * 60 * 60 * 1000;
  const fourHoursMs = 4 * 60 * 60 * 1000;

  let freshCount = 0;
  let staleCount = 0;

  const crawlLogs = domains.map((d) => {
    const lastScan = d.lastScannedAt
      ? new Date(d.lastScannedAt).getTime()
      : null;
    const age = lastScan ? now - lastScan : null;

    let status: "success" | "pending" | "failed" = "pending";
    if (age !== null) {
      status = age < fourHoursMs * 6 ? "success" : "failed"; // > 24h treated as failed
    }

    if (age !== null && age < twoHoursMs) freshCount++;
    if (age !== null && age > fourHoursMs) staleCount++;

    return {
      domain: d.domain,
      lastScannedAt: d.lastScannedAt || null,
      status,
      totalChanges: d.totalChangesCount ?? 0,
    };
  });

  // Sort: most recently scanned first
  crawlLogs.sort((a, b) => {
    if (!a.lastScannedAt && !b.lastScannedAt) return 0;
    if (!a.lastScannedAt) return 1;
    if (!b.lastScannedAt) return -1;
    return (
      new Date(b.lastScannedAt).getTime() - new Date(a.lastScannedAt).getTime()
    );
  });

  const successCount = crawlLogs.filter((l) => l.status === "success").length;
  const crawlSuccessRate =
    crawlLogs.length > 0
      ? Math.round((successCount / crawlLogs.length) * 100)
      : 100;

  // Determine worker status based on data freshness heuristic
  const workerStatus: "active" | "degraded" | "unknown" =
    domains.length === 0
      ? "unknown"
      : freshCount > 0 || crawlSuccessRate >= 80
        ? "active"
        : "degraded";

  return {
    workerUrl,
    queueName,
    cronSchedule,
    workerStatus,
    queueStatus: crawlSuccessRate >= 80 ? "healthy" : "degraded",
    crawlLogs,
    stats: {
      totalDomains: domains.length,
      freshDomains: freshCount,
      staleDomains: staleCount,
      crawlSuccessRate,
    },
  };
}
