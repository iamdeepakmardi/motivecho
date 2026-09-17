import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { isProduction } from "@/lib/production";
import * as schema from "./schema";
import * as relations from "./relations";

const connectionString = process.env.DATABASE_URL;

declare global {
  var _pgClient: ReturnType<typeof postgres> | undefined;
  var _db: ReturnType<typeof drizzle<typeof fullSchema>> | undefined;
  var _isHyperdriveActive: boolean | undefined;
}

const fullSchema = { ...schema, ...relations };

export function getOrCreateDbClient() {
  let connStr = process.env.DATABASE_URL;
  let isHyperdrive = false;

  // 1. Detect Cloudflare Hyperdrive edge connection pooling inside request context (optional)
  try {
    const openNextMod = "@opennextjs/cloudflare";
    const cf = eval("require")(openNextMod);
    const cfContext = cf?.getCloudflareContext?.();
    const hyperdrive = cfContext?.env?.HYPERDRIVE;
    if (hyperdrive?.connectionString) {
      connStr = hyperdrive.connectionString;
      isHyperdrive = true;
    }
  } catch {
    // Standard serverless / local dev runtime fallback
  }

  // Reconnect if Hyperdrive context is now available but previous client was unpooled
  if (isHyperdrive && (!globalThis._db || !globalThis._isHyperdriveActive)) {
    globalThis._db = undefined;
    try {
      globalThis._pgClient?.end?.();
    } catch {}
    globalThis._pgClient = undefined;
  }

  if (globalThis._db) {
    return globalThis._db;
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

    if (
      process.env.NODE_ENV === "production" &&
      !isPooler &&
      connStr.includes(":5432")
    ) {
      console.warn(
        "[Database Warning] Direct session connection (port 5432) detected in production. Highly recommended to use Supabase transaction pooler (port 6543 / pooler.supabase.com) to prevent serverless connection exhaustion.",
      );
    }

    const client =
      globalThis._pgClient ??
      postgres(connStr, {
        prepare: !isPooler, // Disable prepared statements for pooled/Hyperdrive connections
        max: 1, // Single connection per isolate to avoid connection starvation
        idle_timeout: 2, // Allow brief connection reuse across rapid requests
        connect_timeout: 5, // 5s connection timeout to accommodate cross-region cold handshake without hanging
        max_lifetime: isHyperdrive ? 120 : 15, // Let Hyperdrive reuse established TCP sockets for up to 2 minutes
        connection: {
          statement_timeout: 4000, // 4-second server-side query timeout
        },
        ssl:
          connStr.includes("localhost") || isHyperdrive
            ? false
            : { rejectUnauthorized: false },
      });

    globalThis._pgClient = client;
    globalThis._isHyperdriveActive = isHyperdrive;
    const dbInstance = drizzle(client, { schema: fullSchema });
    globalThis._db = dbInstance;

    if (isHyperdrive) {
      console.log(
        "[Database] Connected via Cloudflare Hyperdrive Edge Connection Pooler",
      );
    }
    return dbInstance;
  } catch (error) {
    console.warn(
      "[Database] Could not establish live PostgreSQL connection, operating with fallback store:",
      error,
    );
    return null;
  }
}

// Lazy dynamic proxy: allows module-level imports while resolving Hyperdrive inside request context
export const db = new Proxy(
  {} as ReturnType<typeof drizzle<typeof fullSchema>>,
  {
    get(target, prop, receiver) {
      const client = getOrCreateDbClient();
      if (!client) return undefined;
      const val = Reflect.get(client, prop, receiver);
      return typeof val === "function" ? val.bind(client) : val;
    },
  },
);

/**
 * Safely executes a database query with a timeout.
 * Prevents Cloudflare Worker requests from hanging on stale or severed TCP connections.
 */
export async function withDbTimeout<T>(
  queryPromise: Promise<T>,
  timeoutMs?: number,
  fallback?: T | null,
): Promise<T | null>;
export async function withDbTimeout<T>(
  queryFn: () => Promise<T>,
  timeoutMs?: number,
  fallback?: T | null,
): Promise<T | null>;
export async function withDbTimeout<T>(
  queryOrFn: Promise<T> | (() => Promise<T>),
  timeoutMs: number = 3500,
  fallback: T | null = null,
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const promise =
    typeof queryOrFn === "function"
      ? Promise.resolve().then(() => queryOrFn())
      : Promise.resolve(queryOrFn);

  // Catch any late unhandled rejections from the underlying query promise
  const safeQueryPromise = promise.catch((err) => {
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
