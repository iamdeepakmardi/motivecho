import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { lt, notInArray, sql } from "drizzle-orm";

const CRON_SECRET =
  process.env.CRON_SECRET || process.env.INTERNAL_API_SECRET || "";

function isAuthorized(request: Request): boolean {
  if (process.env.NODE_ENV === "production" && !CRON_SECRET) {
    console.error(
      "[CRON] CRON_SECRET is not configured in production. Rejecting request.",
    );
    return false;
  }
  if (!CRON_SECRET) {
    return process.env.NODE_ENV !== "production";
  }

  const authHeader = request.headers.get("Authorization");
  const xSecret = request.headers.get("x-cron-secret");
  const { searchParams } = new URL(request.url);
  const querySecret = searchParams.get("secret");

  return (
    authHeader === `Bearer ${CRON_SECRET}` ||
    xSecret === CRON_SECRET ||
    querySecret === CRON_SECRET
  );
}

export async function GET(request: Request) {
  return POST(request);
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized cron execution" },
      { status: 401 },
    );
  }

  const startTime = Date.now();

  try {
    if (!db) {
      return NextResponse.json({
        success: true,
        message: "No database connected. Memory-only mode.",
        prunedCount: 0,
      });
    }

    // Retention threshold: default 30 days
    const daysOld = 30;
    const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

    // Query snapshots that are older than 30 days and have no associated change records
    const changeSnapshotIds = await db
      .select({ snapshotId: schema.changes.snapshotId })
      .from(schema.changes)
      .where(sql`${schema.changes.snapshotId} IS NOT NULL`);

    const protectedIds = changeSnapshotIds
      .map((r) => r.snapshotId)
      .filter((id): id is string => Boolean(id));

    let deleteResult;
    if (protectedIds.length > 0) {
      deleteResult = await db.delete(schema.snapshots).where(
        sql`${schema.snapshots.createdAt} < ${cutoffDate} AND ${schema.snapshots.id} NOT IN (${sql.join(
          protectedIds.map((id) => sql`${id}`),
          sql`, `,
        )})`,
      );
    } else {
      deleteResult = await db
        .delete(schema.snapshots)
        .where(lt(schema.snapshots.createdAt, cutoffDate));
    }

    const durationMs = Date.now() - startTime;
    console.log(
      `[CRON: Prune Snapshots] Cleaned stale snapshots older than ${daysOld} days in ${durationMs}ms.`,
    );

    return NextResponse.json({
      success: true,
      message: `Pruning completed in ${durationMs}ms`,
      cutoffDate: cutoffDate.toISOString(),
      durationMs,
    });
  } catch (error) {
    console.error("[CRON: Prune Snapshots] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to prune old snapshots",
      },
      { status: 500 },
    );
  }
}
