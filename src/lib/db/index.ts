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
        max: isPooler ? 15 : 20,
        idle_timeout: 120, // Keep connection alive for 2 minutes to eliminate cold handshakes
        connect_timeout: 10,
        ssl: connStr.includes("localhost")
          ? false
          : { rejectUnauthorized: false },
      });

    globalThis._pgClient = client;
    const dbInstance = drizzle(client, { schema: fullSchema });
    globalThis._db = dbInstance;
    return dbInstance;
  } catch (error) {
    if (isProduction()) {
      console.error("Fatal: Could not connect to PostgreSQL in production.", error);
      throw error;
    }
    console.warn(
      "Could not connect to live PostgreSQL database. Falling back to in-memory store.",
      error,
    );
    return null;
  }
}

export const db = getOrCreateDbClient();

export { fullSchema as schema };
