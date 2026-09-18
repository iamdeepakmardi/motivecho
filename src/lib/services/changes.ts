import { db, schema, withDbTimeout } from "@/lib/db";
import { eq, desc, and, sql, inArray, gte, type SQL } from "drizzle-orm";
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
  sinceDate?: Date;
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
      let allowedCompetitorIds: string[] | null = null;
      if (orgId) {
        const { data: orgComps } = await supabase
          .from("competitors")
          .select("id")
          .eq("org_id", orgId);

        allowedCompetitorIds = (orgComps || []).map((c: any) => c.id);
        if (allowedCompetitorIds.length === 0) {
          return [];
        }
      }

      let query = supabase
        .from("changes")
        .select("*")
        .order("detected_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (filters?.competitorId) {
        if (
          allowedCompetitorIds &&
          !allowedCompetitorIds.includes(filters.competitorId)
        ) {
          return [];
        }
        query = query.eq("competitor_id", filters.competitorId);
      } else if (allowedCompetitorIds) {
        query = query.in("competitor_id", allowedCompetitorIds);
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
      if (filters?.sinceDate) {
        query = query.gte("detected_at", filters.sinceDate.toISOString());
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
          motiveDecoded: r.motive_decoded || undefined,
          threatScore:
            typeof r.threat_score === "number"
              ? r.threat_score
              : r.impact === "high"
                ? 85
                : r.impact === "medium"
                  ? 60
                  : 35,
          salesCounterScript: r.sales_counter_script || undefined,
          counterMove: r.counter_move || undefined,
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
      if (filters?.sinceDate) {
        conditions.push(gte(schema.changes.detectedAt, filters.sinceDate));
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
          motiveDecoded: r.motiveDecoded || undefined,
          threatScore:
            typeof r.threatScore === "number"
              ? r.threatScore
              : r.impact === "high"
                ? 85
                : r.impact === "medium"
                  ? 60
                  : 35,
          salesCounterScript: r.salesCounterScript || undefined,
          counterMove: r.counterMove || undefined,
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
  if (filters?.sinceDate) {
    results = results.filter(
      (c) => new Date(c.detectedAt) >= filters.sinceDate!,
    );
  }

  return results
    .sort(
      (a, b) =>
        new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
    )
    .slice(offset, offset + limit);
}

export async function getChangesCount(
  filters?: ChangeFilterParams,
  orgId?: string,
): Promise<number> {
  // 1. Supabase PostgREST
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      let allowedCompetitorIds: string[] | null = null;
      if (orgId) {
        const { data: orgComps } = await supabase
          .from("competitors")
          .select("id")
          .eq("org_id", orgId);
        allowedCompetitorIds = (orgComps || []).map((c: any) => c.id);
        if (allowedCompetitorIds.length === 0) return 0;
      }

      let query = supabase
        .from("changes")
        .select("id", { count: "exact", head: true });

      if (filters?.competitorId) {
        if (
          allowedCompetitorIds &&
          !allowedCompetitorIds.includes(filters.competitorId)
        ) {
          return 0;
        }
        query = query.eq("competitor_id", filters.competitorId);
      } else if (allowedCompetitorIds) {
        query = query.in("competitor_id", allowedCompetitorIds);
      }

      if (filters?.impact) query = query.eq("impact", filters.impact);
      if (filters?.type) query = query.eq("type", filters.type);
      if (filters?.reviewed !== undefined)
        query = query.eq("reviewed", filters.reviewed);
      if (filters?.sinceDate)
        query = query.gte("detected_at", filters.sinceDate.toISOString());

      const { count, error } = await query;
      if (!error && typeof count === "number") {
        return count;
      }
    } catch (sbErr) {
      console.warn("[Changes] count Supabase notice:", sbErr);
    }
  }

  // 2. Direct PostgreSQL via Drizzle
  if (db) {
    try {
      const { count: countFn } = await import("drizzle-orm");
      const conditions: SQL[] = [];
      if (orgId && !filters?.competitorId) {
        const orgCompetitors = await db.query.competitors.findMany({
          where: eq(schema.competitors.orgId, orgId),
          columns: { id: true },
        });
        const compIds = orgCompetitors.map((c) => c.id);
        if (compIds.length === 0) return 0;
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
      if (filters?.sinceDate) {
        conditions.push(gte(schema.changes.detectedAt, filters.sinceDate));
      }

      const [res] = await db
        .select({ count: countFn() })
        .from(schema.changes)
        .where(conditions.length > 0 ? and(...conditions) : undefined);

      return Number(res?.count || 0);
    } catch (dbErr) {
      console.warn("[Changes] count DB notice:", dbErr);
    }
  }

  // 3. In-memory fallback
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
  if (filters?.sinceDate) {
    results = results.filter(
      (c) => new Date(c.detectedAt) >= filters.sinceDate!,
    );
  }
  return results.length;
}

export async function getChangeById(
  id: string,
  orgId?: string,
): Promise<Change | null> {
  // 1. Primary Edge Layer: Supabase PostgREST
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { data: r, error } = await supabase
        .from("changes")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (!error && r) {
        if (orgId) {
          const { data: comp } = await supabase
            .from("competitors")
            .select("id")
            .eq("id", r.competitor_id)
            .eq("org_id", orgId)
            .maybeSingle();

          if (!comp) {
            return null; // Change belongs to a competitor in another organization
          }
        }

        return {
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
          motiveDecoded: r.motive_decoded || undefined,
          threatScore:
            typeof r.threat_score === "number"
              ? r.threat_score
              : r.impact === "high"
                ? 85
                : r.impact === "medium"
                  ? 60
                  : 35,
          salesCounterScript: r.sales_counter_script || undefined,
          counterMove: r.counter_move || undefined,
          impact: r.impact as Change["impact"],
          detectedAt: safeIsoString(r.detected_at),
          sourceUrl: r.source_url || undefined,
          reviewed: Boolean(r.reviewed),
        };
      }
    } catch (sbErr) {
      console.warn("[Changes] Supabase getChangeById notice:", sbErr);
    }
  }

  // 2. Secondary Layer: Drizzle with timeout
  if (db) {
    try {
      const r = await withDbTimeout(
        db.query.changes.findFirst({
          where: eq(schema.changes.id, id),
        }),
        1500,
        null,
      );
      if (r) {
        if (orgId) {
          const comp = await withDbTimeout(
            db.query.competitors.findFirst({
              where: and(
                eq(schema.competitors.id, r.competitorId),
                eq(schema.competitors.orgId, orgId),
              ),
            }),
            1500,
            null,
          );
          if (!comp) {
            return null;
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
          motiveDecoded: r.motiveDecoded || undefined,
          threatScore:
            typeof r.threatScore === "number"
              ? r.threatScore
              : r.impact === "high"
                ? 85
                : r.impact === "medium"
                  ? 60
                  : 35,
          salesCounterScript: r.salesCounterScript || undefined,
          counterMove: r.counterMove || undefined,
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

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase.from("changes").update({ reviewed: true }).eq("id", id);
    } catch (sbErr) {
      console.warn("[Changes] Supabase markChangeReviewed notice:", sbErr);
    }
  }

  if (db) {
    try {
      await withDbTimeout(
        db
          .update(schema.changes)
          .set({ reviewed: true })
          .where(eq(schema.changes.id, id)),
        1500,
        null,
      );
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
  let writtenToSupabase = false;
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { error } = await supabase.from("changes").insert({
        id: change.id,
        competitor_id: change.competitorId,
        competitor_page_id: change.competitorPageId,
        type: change.type,
        title: change.title,
        before_text: change.before,
        after_text: change.after,
        before_screenshot_url: change.beforeScreenshotUrl,
        after_screenshot_url: change.afterScreenshotUrl,
        ai_explanation: change.aiExplanation,
        why_it_matters: change.whyItMatters,
        competitive_implication: change.competitiveImplication,
        recommended_action: change.recommendedAction,
        motive_decoded: change.motiveDecoded || null,
        threat_score:
          change.threatScore ??
          (change.impact === "high"
            ? 85
            : change.impact === "medium"
              ? 60
              : 35),
        sales_counter_script: change.salesCounterScript || null,
        counter_move: change.counterMove || null,
        impact: change.impact,
        source_url: change.sourceUrl,
        reviewed: change.reviewed,
        detected_at: change.detectedAt,
      });

      if (!error) {
        writtenToSupabase = true;
        // Update competitor changes count
        const { data: comp } = await supabase
          .from("competitors")
          .select("changes_count")
          .eq("id", change.competitorId)
          .maybeSingle();

        const newCount = (comp?.changes_count ?? 0) + 1;
        await supabase
          .from("competitors")
          .update({
            changes_count: newCount,
            last_change_at: change.detectedAt,
          })
          .eq("id", change.competitorId);
      }
    } catch (sbErr) {
      console.warn("[Changes] Supabase addChange notice:", sbErr);
    }
  }

  if (db) {
    try {
      await withDbTimeout(
        (async () => {
          await db
            .insert(schema.changes)
            .values({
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
              motiveDecoded: change.motiveDecoded || null,
              threatScore:
                change.threatScore ??
                (change.impact === "high"
                  ? 85
                  : change.impact === "medium"
                    ? 60
                    : 35),
              salesCounterScript: change.salesCounterScript || null,
              counterMove: change.counterMove || null,
              impact: change.impact,
              sourceUrl: change.sourceUrl,
              reviewed: change.reviewed,
              detectedAt: new Date(change.detectedAt),
            })
            .onConflictDoNothing();

          // Only increment in Drizzle if Supabase was unconfigured or failed
          if (!writtenToSupabase) {
            await db
              .update(schema.competitors)
              .set({
                changesCount: sql`${schema.competitors.changesCount} + 1`,
                lastChangeAt: new Date(change.detectedAt),
              })
              .where(eq(schema.competitors.id, change.competitorId));
          }
        })(),
        1500,
        null,
      );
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
