import { db, schema, withDbTimeout } from "@/lib/db";
import { eq, desc, and, sql, inArray, type SQL } from "drizzle-orm";
import { Change } from "@/lib/mock-data/types";
import { safeIsoString } from "@/lib/utils";
import { allowMemoryFallback } from "@/lib/production";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

let memoryChanges: Change[] = [];

export interface ChangeFilterParams {
  competitorId?: string;
  impact?: "low" | "medium" | "high";
  type?: string;
  reviewed?: boolean;
  limit?: number;
  offset?: number;
}

export async function getChanges(
  filters?: ChangeFilterParams,
  orgId?: string,
): Promise<Change[]> {
  const limit = filters?.limit ?? 100;
  const offset = filters?.offset ?? 0;

  // 1. Primary Edge Path: Supabase PostgREST (HTTPS fetch - fast and non-blocking in Cloudflare Workers)
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      let query = supabase
        .from("changes")
        .select("*")
        .order("detected_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (filters?.competitorId) {
        query = query.eq("competitor_id", filters.competitorId);
      }
      if (filters?.impact) {
        query = query.eq("impact", filters.impact);
      }
      if (filters?.type) {
        query = query.eq("type", filters.type);
      }
      if (filters?.reviewed !== undefined) {
        query = query.eq("reviewed", filters.reviewed);
      }

      const { data, error } = await query;
      if (!error && data && data.length > 0) {
        return data.map((r: any) => ({
          id: r.id,
          competitorId: r.competitor_id,
          competitorPageId: r.competitor_page_id || undefined,
          type: r.type as Change["type"],
          title: r.title,
          before: r.before_text,
          after: r.after_text,
          beforeScreenshotUrl: r.before_screenshot_url || undefined,
          afterScreenshotUrl: r.after_screenshot_url || undefined,
          aiExplanation: r.ai_explanation,
          whyItMatters: r.why_it_matters,
          competitiveImplication: r.competitive_implication,
          recommendedAction: r.recommended_action,
          impact: r.impact as Change["impact"],
          detectedAt: safeIsoString(r.detected_at),
          sourceUrl: r.source_url || undefined,
          reviewed: Boolean(r.reviewed),
        }));
      }
    } catch (sbErr) {
      console.warn("[Changes] Supabase PostgREST notice:", sbErr);
    }
  }

  // 2. Secondary Path: Live PostgreSQL via Hyperdrive/Drizzle with fail-fast timeout
  if (db) {
    try {
      const conditions: SQL[] = [];

      // If orgId is provided and no specific competitorId requested, filter by org's competitors
      if (orgId && !filters?.competitorId) {
        const orgCompetitors = await db.query.competitors.findMany({
          where: eq(schema.competitors.orgId, orgId),
          columns: { id: true },
        });
        const compIds = orgCompetitors.map((c) => c.id);
        if (compIds.length === 0) {
          return [];
        }
        conditions.push(inArray(schema.changes.competitorId, compIds));
      }

      if (filters?.competitorId) {
        conditions.push(eq(schema.changes.competitorId, filters.competitorId));
      }
      if (filters?.impact) {
        conditions.push(eq(schema.changes.impact, filters.impact));
      }
      if (filters?.type) {
        conditions.push(eq(schema.changes.type, filters.type));
      }
      if (filters?.reviewed !== undefined) {
        conditions.push(eq(schema.changes.reviewed, filters.reviewed));
      }

      const records = await withDbTimeout(
        db.query.changes.findMany({
          where: conditions.length > 0 ? and(...conditions) : undefined,
          orderBy: [desc(schema.changes.detectedAt)],
          limit,
          offset,
        }),
        2500,
        null,
      );

      if (records) {
        return records.map((r) => ({
          id: r.id,
          competitorId: r.competitorId,
          competitorPageId: r.competitorPageId ?? undefined,
          type: r.type as Change["type"],
          title: r.title,
          before: r.beforeText,
          after: r.afterText,
          beforeScreenshotUrl: r.beforeScreenshotUrl ?? undefined,
          afterScreenshotUrl: r.afterScreenshotUrl ?? undefined,
          aiExplanation: r.aiExplanation,
          whyItMatters: r.whyItMatters,
          competitiveImplication: r.competitiveImplication,
          recommendedAction: r.recommendedAction,
          impact: r.impact as Change["impact"],
          detectedAt: safeIsoString(r.detectedAt),
          sourceUrl: r.sourceUrl,
          reviewed: r.reviewed,
        }));
      }
    } catch (err) {
      console.warn("DB query failed, falling back to memory:", err);
    }
  }

  // Memory fallback
  let results = [...memoryChanges];
  if (filters?.competitorId) {
    results = results.filter((c) => c.competitorId === filters.competitorId);
  }
  if (filters?.impact) {
    results = results.filter((c) => c.impact === filters.impact);
  }
  if (filters?.type) {
    results = results.filter((c) => c.type === filters.type);
  }
  if (filters?.reviewed !== undefined) {
    results = results.filter((c) => c.reviewed === filters.reviewed);
  }

  return results
    .sort(
      (a, b) =>
        new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
    )
    .slice(offset, offset + limit);
}

export async function getChangeById(
  id: string,
  orgId?: string,
): Promise<Change | null> {
  if (db) {
    try {
      const r = await db.query.changes.findFirst({
        where: eq(schema.changes.id, id),
      });
      if (r) {
        if (orgId) {
          const comp = await db.query.competitors.findFirst({
            where: and(
              eq(schema.competitors.id, r.competitorId),
              eq(schema.competitors.orgId, orgId),
            ),
          });
          if (!comp) {
            return null; // Change belongs to a competitor in another organization
          }
        }

        return {
          id: r.id,
          competitorId: r.competitorId,
          competitorPageId: r.competitorPageId ?? undefined,
          type: r.type as Change["type"],
          title: r.title,
          before: r.beforeText,
          after: r.afterText,
          beforeScreenshotUrl: r.beforeScreenshotUrl ?? undefined,
          afterScreenshotUrl: r.afterScreenshotUrl ?? undefined,
          aiExplanation: r.aiExplanation,
          whyItMatters: r.whyItMatters,
          competitiveImplication: r.competitiveImplication,
          recommendedAction: r.recommendedAction,
          impact: r.impact as Change["impact"],
          detectedAt: safeIsoString(r.detectedAt),
          sourceUrl: r.sourceUrl,
          reviewed: r.reviewed,
        };
      }
    } catch (err) {
      console.warn("DB query failed, falling back to memory:", err);
    }
  }
  return memoryChanges.find((c) => c.id === id) || null;
}

export async function markChangeReviewed(
  id: string,
  orgId?: string,
): Promise<boolean> {
  if (orgId) {
    const change = await getChangeById(id, orgId);
    if (!change) return false;
  }

  if (db) {
    try {
      await db
        .update(schema.changes)
        .set({ reviewed: true })
        .where(eq(schema.changes.id, id));
    } catch (err) {
      console.warn("DB update failed:", err);
      if (!allowMemoryFallback()) throw err;
    }
  }

  if (allowMemoryFallback()) {
    memoryChanges = memoryChanges.map((c) =>
      c.id === id ? { ...c, reviewed: true } : c,
    );
  }

  return true;
}

export async function addChange(change: Change): Promise<Change> {
  if (db) {
    try {
      await db.insert(schema.changes).values({
        id: change.id,
        competitorId: change.competitorId,
        competitorPageId: change.competitorPageId,
        type: change.type,
        title: change.title,
        beforeText: change.before,
        afterText: change.after,
        beforeScreenshotUrl: change.beforeScreenshotUrl,
        afterScreenshotUrl: change.afterScreenshotUrl,
        aiExplanation: change.aiExplanation,
        whyItMatters: change.whyItMatters,
        competitiveImplication: change.competitiveImplication,
        recommendedAction: change.recommendedAction,
        impact: change.impact,
        sourceUrl: change.sourceUrl,
        reviewed: change.reviewed,
        detectedAt: new Date(change.detectedAt),
      });

      // Increment competitor changes count in DB
      await db
        .update(schema.competitors)
        .set({
          changesCount: sql`${schema.competitors.changesCount} + 1`,
          lastChangeAt: new Date(change.detectedAt),
        })
        .where(eq(schema.competitors.id, change.competitorId));
    } catch (err) {
      console.warn("DB insert failed:", err);
    }
  }
  memoryChanges.unshift(change);
  return change;
}

export function addChangeToMemory(change: Change): void {
  memoryChanges.unshift(change);
}

export function clearChangesMemory(): void {
  memoryChanges = [];
}
