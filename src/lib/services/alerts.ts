import { db, schema } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { Alert } from "@/lib/mock-data/types";
import { safeIsoString } from "@/lib/utils";

let memoryAlerts: Alert[] = [];

export async function getAlerts(): Promise<Alert[]> {
  if (db) {
    try {
      const records = await db.query.alerts.findMany({
        orderBy: [desc(schema.alerts.createdAt)],
      });
      if (records && records.length > 0) {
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

export async function markAlertRead(id: string): Promise<boolean> {
  if (db) {
    try {
      await db
        .update(schema.alerts)
        .set({ read: true })
        .where(eq(schema.alerts.id, id));
    } catch (err) {
      console.warn("DB update failed:", err);
    }
  }
  memoryAlerts = memoryAlerts.map((a) =>
    a.id === id ? { ...a, read: true } : a,
  );
  return true;
}

export async function dismissAlert(id: string): Promise<boolean> {
  if (db) {
    try {
      await db
        .update(schema.alerts)
        .set({ dismissed: true })
        .where(eq(schema.alerts.id, id));
    } catch (err) {
      console.warn("DB update failed:", err);
    }
  }
  memoryAlerts = memoryAlerts.map((a) =>
    a.id === id ? { ...a, dismissed: true } : a,
  );
  return true;
}
