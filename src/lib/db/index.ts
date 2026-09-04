import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { isProduction } from "@/lib/production";
import * as schema from "./schema";
import * as relations from "./relations";

const connectionString = process.env.DATABASE_URL;

// Global singleton client for serverless / dev runtime reuse
declare global {
  var _pgClient: ReturnType<typeof postgres> | undefined;
  var _db: ReturnType<typeof drizzle<typeof fullSchema>> | undefined;
}

const fullSchema = { ...schema, ...relations };

function getOrCreateDbClient() {
  if (globalThis._db) {
    return globalThis._db;
  }

  let connStr = process.env.DATABASE_URL;
  let isHyperdrive = false;

  // 1. Detect Cloudflare Hyperdrive edge connection pooling if available
  try {
    const { getCloudflareContext } = require("@opennextjs/cloudflare");
    const cfContext = getCloudflareContext();
    const hyperdrive = cfContext?.env?.HYPERDRIVE;
    if (hyperdrive?.connectionString) {
      connStr = hyperdrive.connectionString;
      isHyperdrive = true;
      console.log("[Database] Connected via Cloudflare Hyperdrive Edge Connection Pooler");
    }
  } catch {
    // Standard serverless / local dev runtime fallback
  }

  if (!connStr || connStr.includes("placeholder") || connStr.length < 10) {
    return null;
  }

  try {
    const isPooler =
      isHyperdrive ||
      connStr.includes("pooler.supabase.com") ||
      connStr.includes(":6543") ||
      connStr.includes("pgbouncer=true");

    const client =
      globalThis._pgClient ??
      postgres(connStr, {
        prepare: !isPooler, // Disable prepared statements when connecting through Supabase Transaction Pooler / Hyperdrive
        max: 1, // Single connection per isolate to avoid connection starvation/exhaustion in serverless edge
        idle_timeout: 1, // Aggressively close idle connections to prevent stale TCP sockets across isolate freezes
        connect_timeout: isHyperdrive ? 1 : 2, // Hyperdrive connects locally to edge proxy (<1ms)
        max_lifetime: isHyperdrive ? 60 : 15, // Longer lifetime when pooled by Hyperdrive
        connection: {
          statement_timeout: 2500, // 2.5-second server-side timeout to avoid hung queries
        },
        ssl: connStr.includes("localhost") || isHyperdrive
          ? false
          : { rejectUnauthorized: false },
      });

    globalThis._pgClient = client;
    const dbInstance = drizzle(client, { schema: fullSchema });
    globalThis._db = dbInstance;
    return dbInstance;
  } catch (error) {
    console.warn(
      "[Database] Could not establish live PostgreSQL connection, operating with fallback store:",
      error,
    );
    return null;
  }
}

export const db = getOrCreateDbClient();

/**
 * Safely executes a database query with a timeout.
 * Prevents Cloudflare Worker requests from hanging on stale or severed TCP connections.
 */
export async function withDbTimeout<T>(
  queryPromise: Promise<T>,
  timeoutMs: number = 2000,
  fallback: T | null = null,
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  // Catch any late unhandled rejections from the underlying query promise
  const safeQueryPromise = Promise.resolve(queryPromise).catch((err) => {
    console.warn("[Database] Safe query execution error:", err);
    return fallback;
  });

  try {
    return await Promise.race([
      safeQueryPromise,
      new Promise<T | null>((resolve) => {
        timer = setTimeout(() => {
          console.warn(
            `[Database] Query exceeded ${timeoutMs}ms timeout; returning fallback`,
          );
          resolve(fallback);
        }, timeoutMs);
      }),
    ]);
  } catch (err) {
    console.warn("[Database] Query failed with error:", err);
    return fallback;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export { fullSchema as schema };
