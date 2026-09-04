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

  const connStr = process.env.DATABASE_URL;
  if (!connStr || connStr.includes("placeholder") || connStr.length < 10) {
    return null;
  }

  try {
    const isPooler =
      connStr.includes("pooler.supabase.com") ||
      connStr.includes(":6543") ||
      connStr.includes("pgbouncer=true");

    const client =
      globalThis._pgClient ??
      postgres(connStr, {
        prepare: !isPooler, // Disable prepared statements when connecting through Supabase Transaction Pooler / Hyperdrive
        max: isPooler ? 5 : 5, // Keep connection pool small in serverless/edge environments
        idle_timeout: 10, // Close idle connections after 10s to prevent stale TCP sockets across isolate freezes
        connect_timeout: 4, // Fail fast on connection attempts
        max_lifetime: 30, // Cycle connections every 30s to keep sockets healthy
        connection: {
          statement_timeout: 5000, // 5-second server-side timeout to avoid hung queries
        },
        ssl: connStr.includes("localhost")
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
  timeoutMs: number = 3000,
  fallback: T | null = null,
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      queryPromise,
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
