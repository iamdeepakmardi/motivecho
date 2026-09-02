import { db, schema } from "@/lib/db";

export interface AuditLogParams {
  orgId: string;
  userId?: string | null;
  actorEmail: string;
  action:
    | "member.invited"
    | "member.removed"
    | "member.role_updated"
    | "competitor.created"
    | "competitor.deleted"
    | "competitor.monitoring_toggled"
    | "page.added"
    | "page.deleted"
    | "webhook.updated"
    | "auth.password_reset";
  targetType: "competitor" | "page" | "member" | "settings" | "auth";
  targetId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/**
 * Records an immutable audit log record for workspace administrative actions.
 */
export async function recordAuditLog(params: AuditLogParams): Promise<void> {
  if (!db) return;

  try {
    const id = `audit-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    await db.insert(schema.auditLogs).values({
      id,
      orgId: params.orgId,
      userId: params.userId || null,
      action: params.action,
      actorEmail: params.actorEmail,
      targetType: params.targetType,
      targetId: params.targetId || null,
      details: params.details || {},
      ipAddress: params.ipAddress || null,
      userAgent: params.userAgent || null,
    });
  } catch (err) {
    console.warn("[Audit Log] Failed to persist audit record:", err);
  }
}
