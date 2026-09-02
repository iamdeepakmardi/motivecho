import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { isProduction } from "@/lib/production";
import * as schema from "./schema";
import * as relations from "./relations";

const connectionString = process.env.DATABASE_URL;

// Global singleton client for serverless / edge reuse
declare global {
  var _db: ReturnType<typeof drizzle<typeof fullSchema>> | undefined;
}

const fullSchema = { ...schema, ...relations };

function createDbClient() {
  const connStr = process.env.DATABASE_URL;
  if (!connStr || connStr.includes("placeholder") || connStr.length < 10) {
    return null;
  }

  try {
    const isPooler =
      connStr.includes("pooler.supabase.com") ||
      connStr.includes(":6543") ||
      connStr.includes("pgbouncer=true");
    const client = postgres(connStr, {
      prepare: !isPooler, // Disable prepared statements when connecting through Supabase Transaction Pooler / Hyperdrive
      max: isPooler ? 5 : 10,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: connStr.includes("localhost")
        ? false
        : { rejectUnauthorized: false },
    });
    return drizzle(client, { schema: fullSchema });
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

export const db = createDbClient();

if (process.env.NODE_ENV !== "production" && db) {
  globalThis._db = db;
}

export { fullSchema as schema };
