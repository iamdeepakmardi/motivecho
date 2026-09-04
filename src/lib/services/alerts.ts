import { db, schema, withDbTimeout } from "@/lib/db";
import { eq, desc, and } from "drizzle-orm";
import { Alert } from "@/lib/mock-data/types";
import { safeIsoString } from "@/lib/utils";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

let memoryAlerts: Alert[] = [];

export async function getAlerts(orgId?: string): Promise<Alert[]> {
  // 1. Primary Edge Path: Supabase PostgREST (HTTPS fetch - non-blocking in Cloudflare Workers)
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      let query = supabase
        .from("alerts")
        .select("*")
        .order("created_at", { ascending: false });

      if (orgId) {
        query = query.eq("org_id", orgId);
      }

      const { data, error } = await query;
      if (!error && data && data.length > 0) {
        return data.map((r: any) => ({
          id: r.id,
          changeId: r.change_id || "",
          competitorId: r.competitor_id,
          title: r.title,
          impact: (r.impact as Alert["impact"]) || "medium",
          read: Boolean(r.read),
          dismissed: Boolean(r.dismissed),
          createdAt: safeIsoString(r.created_at),
        }));
      }
    } catch (sbErr) {
      console.warn("[Alerts] Supabase PostgREST query notice:", sbErr);
    }
  }

  // 2. Secondary Path: Live PostgreSQL via Hyperdrive/Drizzle with fail-fast timeout
  if (db) {
    try {
      const records = await withDbTimeout(
        db.query.alerts.findMany({
          where: orgId ? eq(schema.alerts.orgId, orgId) : undefined,
          orderBy: [desc(schema.alerts.createdAt)],
        }),
        2500,
        null,
      );
      if (records) {
        return records.map((r) => ({
          id: r.id,
          changeId: r.changeId || "",
          competitorId: r.competitorId,
          title: r.title,
          impact: (r.impact as Alert["impact"]) || "medium",
          read: Boolean(r.read),
          dismissed: Boolean(r.dismissed),
          createdAt: safeIsoString(r.createdAt),
        }));
      }
    } catch (err) {
      console.warn("DB query failed, using memory:", err);
    }
  }
  return memoryAlerts;
}

export async function markAlertRead(
  id: string,
  orgId?: string,
): Promise<boolean> {
  // 1. Primary Edge Path: Supabase PostgREST
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      let query = supabase.from("alerts").update({ read: true }).eq("id", id);
      if (orgId) {
        query = query.eq("org_id", orgId);
      }
      await query;
    } catch (sbErr) {
      console.warn("[Alerts] Supabase markAlertRead notice:", sbErr);
    }
  }

  // 2. Secondary Path: Live PostgreSQL via Hyperdrive/Drizzle with timeout
  if (db) {
    try {
      const condition = orgId
        ? and(eq(schema.alerts.id, id), eq(schema.alerts.orgId, orgId))
        : eq(schema.alerts.id, id);

      await withDbTimeout(
        () => db!.update(schema.alerts).set({ read: true }).where(condition),
        1500,
        null,
      );
    } catch (err) {
      console.warn("DB update failed:", err);
    }
  }
  memoryAlerts = memoryAlerts.map((a) =>
    a.id === id ? { ...a, read: true } : a,
  );
  return true;
}

export async function dismissAlert(
  id: string,
  orgId?: string,
): Promise<boolean> {
  // 1. Primary Edge Path: Supabase PostgREST
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      let query = supabase.from("alerts").update({ dismissed: true }).eq("id", id);
      if (orgId) {
        query = query.eq("org_id", orgId);
      }
      await query;
    } catch (sbErr) {
      console.warn("[Alerts] Supabase dismissAlert notice:", sbErr);
    }
  }

  // 2. Secondary Path: Live PostgreSQL via Hyperdrive/Drizzle with timeout
  if (db) {
    try {
      const condition = orgId
        ? and(eq(schema.alerts.id, id), eq(schema.alerts.orgId, orgId))
        : eq(schema.alerts.id, id);

      await withDbTimeout(
        () => db!.update(schema.alerts).set({ dismissed: true }).where(condition),
        1500,
        null,
      );
    } catch (err) {
      console.warn("DB update failed:", err);
    }
  }
  memoryAlerts = memoryAlerts.map((a) =>
    a.id === id ? { ...a, dismissed: true } : a,
  );
  return true;
}

export async function markAllAlertsRead(orgId?: string): Promise<boolean> {
  // 1. Primary Edge Path: Supabase PostgREST
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      let query = supabase.from("alerts").update({ read: true }).eq("read", false);
      if (orgId) {
        query = query.eq("org_id", orgId);
      }
      await query;
    } catch (sbErr) {
      console.warn("[Alerts] Supabase markAllAlertsRead notice:", sbErr);
    }
  }

  // 2. Secondary Path: Live PostgreSQL via Hyperdrive/Drizzle with timeout
  if (db) {
    try {
      if (orgId) {
        await withDbTimeout(
          () =>
            db!
              .update(schema.alerts)
              .set({ read: true })
              .where(
                and(eq(schema.alerts.orgId, orgId), eq(schema.alerts.read, false)),
              ),
          1500,
          null,
        );
      } else {
        await withDbTimeout(
          () =>
            db!
              .update(schema.alerts)
              .set({ read: true })
              .where(eq(schema.alerts.read, false)),
          1500,
          null,
        );
      }
    } catch (err) {
      console.warn("DB markAllAlertsRead failed:", err);
    }
  }
  memoryAlerts = memoryAlerts.map((a) => ({ ...a, read: true }));
  return true;
}
