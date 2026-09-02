import { db, schema } from "@/lib/db";
import { eq, desc, sql } from "drizzle-orm";
import { subDays } from "date-fns";
import { safeIsoString } from "@/lib/utils";

export interface GlobalDomainItem {
  id: string;
  domain: string;
  name: string;
  industry: string;
  logoUrl?: string | null;
  isAdminTracked: boolean;
  trackingSince: string;
  lastScannedAt: string;
  totalChangesCount: number;
  status: "active" | "paused";
}

export interface GlobalTimelineItem {
  id: string;
  domain: string;
  pageType: string;
  changeType: string; // "pricing" | "product" | "messaging"
  title: string;
  beforeSnippet?: string | null;
  afterSnippet?: string | null;
  beforeScreenshotUrl?: string | null;
  afterScreenshotUrl?: string | null;
  aiExplanation: string;
  impact: "low" | "medium" | "high";
  detectedAt: string;
  isLocked?: boolean;
}

// Zero fake changes — timeline only populates when real crawl comparisons execute
export const SEED_GLOBAL_TIMELINE: Record<string, GlobalTimelineItem[]> = {};

// Active domains tracked by the Global Radar (starting with user's live deployment heirviewhq.com)
export const SEED_GLOBAL_DOMAINS: GlobalDomainItem[] = [
  {
    id: "gdom-heirview",
    domain: "heirviewhq.com",
    name: "Auto WhatsApp (Heirview)",
    industry: "AI & Automation",
    logoUrl: "https://heirviewhq.com/favicon.ico",
    isAdminTracked: true,
    trackingSince: new Date().toISOString(),
    lastScannedAt: new Date().toISOString(),
    totalChangesCount: 0,
    status: "active",
  },
  {
    id: "gdom-stripe",
    domain: "stripe.com",
    name: "Stripe",
    industry: "Fintech",
    logoUrl: "https://stripe.com/favicon.ico",
    isAdminTracked: true,
    trackingSince: new Date().toISOString(),
    lastScannedAt: new Date().toISOString(),
    totalChangesCount: 0,
    status: "active",
  },
  {
    id: "gdom-linear",
    domain: "linear.app",
    name: "Linear",
    industry: "Productivity",
    logoUrl: "https://linear.app/favicon.ico",
    isAdminTracked: true,
    trackingSince: new Date().toISOString(),
    lastScannedAt: new Date().toISOString(),
    totalChangesCount: 0,
    status: "active",
  },
  {
    id: "gdom-cloudflare",
    domain: "cloudflare.com",
    name: "Cloudflare",
    industry: "Infrastructure",
    logoUrl: "https://cloudflare.com/favicon.ico",
    isAdminTracked: true,
    trackingSince: new Date().toISOString(),
    lastScannedAt: new Date().toISOString(),
    totalChangesCount: 0,
    status: "active",
  },
];

// Global in-memory mutable store for standalone / fallback runtime
let runtimeDomains = [...SEED_GLOBAL_DOMAINS];
let runtimeTimeline: Record<string, GlobalTimelineItem[]> = { ...SEED_GLOBAL_TIMELINE };

export async function getGlobalDomains(): Promise<GlobalDomainItem[]> {
  if (db) {
    try {
      const rows = await db.query.globalDomains.findMany({
        orderBy: [desc(schema.globalDomains.totalChangesCount)],
      });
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
  const cleanDomain = item.domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
  const newDomain: GlobalDomainItem = {
    id: `gdom-${cleanDomain.replace(/[^a-zA-Z0-9]/g, "_")}`,
    domain: cleanDomain,
    name: item.name || cleanDomain,
    industry: item.industry || "Technology",
    logoUrl: item.logoUrl || `https://${cleanDomain}/favicon.ico`,
    isAdminTracked: item.isAdminTracked ?? true,
    trackingSince: new Date().toISOString(),
    lastScannedAt: new Date().toISOString(),
    totalChangesCount: runtimeTimeline[cleanDomain]?.length ?? 0,
    status: item.status || "active",
  };

  if (db) {
    try {
      await db.insert(schema.globalDomains).values({
        id: newDomain.id,
        domain: newDomain.domain,
        name: newDomain.name,
        industry: newDomain.industry,
        logoUrl: newDomain.logoUrl,
        isAdminTracked: newDomain.isAdminTracked,
        trackingSince: new Date(newDomain.trackingSince),
        lastScannedAt: new Date(newDomain.lastScannedAt),
        totalChangesCount: newDomain.totalChangesCount,
        status: newDomain.status,
      }).onConflictDoUpdate({
        target: schema.globalDomains.domain,
        set: {
          name: newDomain.name,
          industry: newDomain.industry,
          status: newDomain.status,
        },
      });
    } catch (err) {
      console.warn("[VaultService] DB domain insert failed:", err);
    }
  }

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
  if (db) {
    try {
      await db.update(schema.globalDomains)
        .set({ status })
        .where(eq(schema.globalDomains.domain, domain));
    } catch (err) {
      console.warn("[VaultService] DB domain status update failed:", err);
    }
  }

  const item = runtimeDomains.find(d => d.domain === domain);
  if (item) {
    item.status = status;
    return true;
  }
  return false;
}

export async function deleteGlobalDomain(domain: string): Promise<boolean> {
  if (db) {
    try {
      await db.delete(schema.globalDomains).where(eq(schema.globalDomains.domain, domain));
    } catch (err) {
      console.warn("[VaultService] DB domain delete failed:", err);
    }
  }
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

  if (db) {
    try {
      await db.insert(schema.globalChangeTimeline).values({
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
      });

      // Increment domain count
      await db.update(schema.globalDomains)
        .set({
          totalChangesCount: sql`${schema.globalDomains.totalChangesCount} + 1`,
          lastScannedAt: new Date(),
        })
        .where(eq(schema.globalDomains.domain, domain));
    } catch (err) {
      console.warn("[VaultService] DB insert timeline failed:", err);
    }
  }

  // Update runtime memory
  if (!runtimeTimeline[domain]) {
    runtimeTimeline[domain] = [];
  }
  runtimeTimeline[domain] = [newChange, ...runtimeTimeline[domain]];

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

  if (db) {
    try {
      const rows = await db.query.globalChangeTimeline.findMany({
        where: eq(schema.globalChangeTimeline.domain, cleanDomain),
        orderBy: [desc(schema.globalChangeTimeline.detectedAt)],
      });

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

  // Determine cutoff date for gating
  const cutoffDate = isVaultUnlocked
    ? subDays(new Date(), 365) // 1 year history unlocked
    : userJoinDate
      ? userJoinDate
      : new Date(Date.now() - 1000 * 60 * 60 * 24 * 30);

  let lockedCount = 0;
  const processedChanges = rawChanges.map((change, index) => {
    const changeDate = new Date(change.detectedAt);
    if (isVaultUnlocked) {
      return { ...change, isLocked: false };
    }

    const isFreeVisible = index < 2 || changeDate >= cutoffDate;

    if (!isFreeVisible) {
      lockedCount++;
      return {
        ...change,
        isLocked: true,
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
