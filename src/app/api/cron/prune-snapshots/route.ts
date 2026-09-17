import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { lt, notInArray, sql } from "drizzle-orm";
import { storageService } from "@/lib/services/storage";
import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

const CRON_SECRET = process.env.CRON_SECRET || "";
const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET || "";

function isAuthorized(request: Request): boolean {
  if (
    process.env.NODE_ENV === "production" &&
    !CRON_SECRET &&
    !INTERNAL_API_SECRET
  ) {
    console.error(
      "[CRON] Neither CRON_SECRET nor INTERNAL_API_SECRET configured in production. Rejecting request.",
    );
    return false;
  }
  if (!CRON_SECRET && !INTERNAL_API_SECRET) {
    return process.env.NODE_ENV !== "production";
  }

  const authHeader = request.headers.get("Authorization");
  const xSecret = request.headers.get("x-cron-secret");
  const xInternal = request.headers.get("x-internal-secret");
  const { searchParams } = new URL(request.url);
  // Disallow query parameter secrets in production to prevent URL logging in proxies/analytics
  const allowQuerySecret = process.env.NODE_ENV !== "production";
  const querySecret = allowQuerySecret ? searchParams.get("secret") : null;

  const matchesCron =
    Boolean(CRON_SECRET) &&
    (authHeader === `Bearer ${CRON_SECRET}` ||
      xSecret === CRON_SECRET ||
      (querySecret !== null && querySecret === CRON_SECRET));

  const matchesInternal =
    Boolean(INTERNAL_API_SECRET) &&
    (authHeader === `Bearer ${INTERNAL_API_SECRET}` ||
      xInternal === INTERNAL_API_SECRET ||
      (querySecret !== null && querySecret === INTERNAL_API_SECRET));

  return matchesCron || matchesInternal;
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

    // 1. Find stale snapshots to retrieve storage URLs before DB deletion
    let staleSnapshots: Array<{
      id: string;
      storageUrlHtml: string | null;
      storageUrlScreenshot: string | null;
    }> = [];
    if (protectedIds.length > 0) {
      staleSnapshots = await db
        .select({
          id: schema.snapshots.id,
          storageUrlHtml: schema.snapshots.storageUrlHtml,
          storageUrlScreenshot: schema.snapshots.storageUrlScreenshot,
        })
        .from(schema.snapshots)
        .where(
          sql`${schema.snapshots.createdAt} < ${cutoffDate} AND ${schema.snapshots.id} NOT IN (${sql.join(
            protectedIds.map((id) => sql`${id}`),
            sql`, `,
          )})`,
        );
    } else {
      staleSnapshots = await db
        .select({
          id: schema.snapshots.id,
          storageUrlHtml: schema.snapshots.storageUrlHtml,
          storageUrlScreenshot: schema.snapshots.storageUrlScreenshot,
        })
        .from(schema.snapshots)
        .where(lt(schema.snapshots.createdAt, cutoffDate));
    }

    // Helper to extract storage key from public URL or key
    const extractStorageKey = (urlOrKey: string | null): string | null => {
      if (!urlOrKey) return null;
      if (urlOrKey.startsWith("http")) {
        const parts = urlOrKey.split("/competitor-snapshots/");
        if (parts.length > 1) {
          return decodeURIComponent(parts[1].split("?")[0]);
        }
      }
      return urlOrKey;
    };

    // 2. Prune storage objects to prevent bucket bloat and leaks
    const storageKeysToDelete = staleSnapshots
      .flatMap((s) => [
        extractStorageKey(s.storageUrlHtml),
        extractStorageKey(s.storageUrlScreenshot),
      ])
      .filter((k): k is string => Boolean(k));

    if (storageKeysToDelete.length > 0) {
      await storageService.deleteFiles(storageKeysToDelete);
    }

    // 3. Remove records from database
    let deleteResult;
    if (staleSnapshots.length > 0) {
      const idsToDelete = staleSnapshots.map((s) => s.id);
      deleteResult = await db.delete(schema.snapshots).where(
        sql`${schema.snapshots.id} IN (${sql.join(
          idsToDelete.map((id) => sql`${id}`),
          sql`, `,
        )})`,
      );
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
    return internalErrorResponse(error, "Failed to prune old snapshots");
  }
}
