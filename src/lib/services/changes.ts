import { db, schema } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { Change } from "@/lib/mock-data/types";
import { mockChanges } from "@/lib/mock-data/seed";

let memoryChanges: Change[] = [...mockChanges];

export interface ChangeFilterParams {
  competitorId?: string;
  impact?: "low" | "medium" | "high";
  type?: string;
  reviewed?: boolean;
}

export async function getChanges(filters?: ChangeFilterParams): Promise<Change[]> {
  if (db) {
    try {
      const records = await db.query.changes.findMany({
        orderBy: [desc(schema.changes.detectedAt)],
      });
      if (records.length > 0) {
        let results = records.map(r => ({
          id: r.id,
          competitorId: r.competitorId,
          type: r.type as Change["type"],
          title: r.title,
          before: r.beforeText,
          after: r.afterText,
          aiExplanation: r.aiExplanation,
          whyItMatters: r.whyItMatters,
          competitiveImplication: r.competitiveImplication,
          recommendedAction: r.recommendedAction,
          impact: r.impact as Change["impact"],
          detectedAt: r.detectedAt.toISOString(),
          sourceUrl: r.sourceUrl,
          reviewed: r.reviewed,
        }));

        if (filters?.competitorId) {
          results = results.filter(c => c.competitorId === filters.competitorId);
        }
        if (filters?.impact) {
          results = results.filter(c => c.impact === filters.impact);
        }
        if (filters?.type) {
          results = results.filter(c => c.type === filters.type);
        }
        if (filters?.reviewed !== undefined) {
          results = results.filter(c => c.reviewed === filters.reviewed);
        }
        return results;
      }
    } catch (err) {
      console.warn("DB query failed, falling back to memory:", err);
    }
  }

  let results = [...memoryChanges];
  if (filters?.competitorId) {
    results = results.filter(c => c.competitorId === filters.competitorId);
  }
  if (filters?.impact) {
    results = results.filter(c => c.impact === filters.impact);
  }
  if (filters?.type) {
    results = results.filter(c => c.type === filters.type);
  }
  if (filters?.reviewed !== undefined) {
    results = results.filter(c => c.reviewed === filters.reviewed);
  }

  return results.sort((a, b) => new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime());
}

export async function getChangeById(id: string): Promise<Change | null> {
  if (db) {
    try {
      const r = await db.query.changes.findFirst({
        where: eq(schema.changes.id, id),
      });
      if (r) {
        return {
          id: r.id,
          competitorId: r.competitorId,
          type: r.type as Change["type"],
          title: r.title,
          before: r.beforeText,
          after: r.afterText,
          aiExplanation: r.aiExplanation,
          whyItMatters: r.whyItMatters,
          competitiveImplication: r.competitiveImplication,
          recommendedAction: r.recommendedAction,
          impact: r.impact as Change["impact"],
          detectedAt: r.detectedAt.toISOString(),
          sourceUrl: r.sourceUrl,
          reviewed: r.reviewed,
        };
      }
    } catch (err) {
      console.warn("DB query failed, falling back to memory:", err);
    }
  }
  return memoryChanges.find(c => c.id === id) || null;
}

export async function markChangeReviewed(id: string): Promise<boolean> {
  if (db) {
    try {
      await db.update(schema.changes)
        .set({ reviewed: true })
        .where(eq(schema.changes.id, id));
    } catch (err) {
      console.warn("DB update failed:", err);
    }
  }
  memoryChanges = memoryChanges.map(c => c.id === id ? { ...c, reviewed: true } : c);
  return true;
}

export async function addChange(change: Change): Promise<Change> {
  if (db) {
    try {
      await db.insert(schema.changes).values({
        id: change.id,
        competitorId: change.competitorId,
        type: change.type,
        title: change.title,
        beforeText: change.before,
        afterText: change.after,
        aiExplanation: change.aiExplanation,
        whyItMatters: change.whyItMatters,
        competitiveImplication: change.competitiveImplication,
        recommendedAction: change.recommendedAction,
        impact: change.impact,
        sourceUrl: change.sourceUrl,
        reviewed: change.reviewed,
        detectedAt: new Date(change.detectedAt),
      });
    } catch (err) {
      console.warn("DB insert failed:", err);
    }
  }
  memoryChanges.unshift(change);
  return change;
}
