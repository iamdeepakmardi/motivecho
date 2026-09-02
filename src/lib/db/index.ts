import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import * as relations from "./relations";

const connectionString = process.env.DATABASE_URL;

// Global singleton client for serverless / edge reuse
declare global {
  var _db: ReturnType<typeof drizzle<typeof fullSchema>> | undefined;
}

const fullSchema = { ...schema, ...relations };

function createDbClient() {
  if (
    !connectionString ||
    (connectionString.includes("localhost:5432/competitor_radar") &&
      !process.env.ENABLE_LOCAL_PG)
  ) {
    return null;
  }

  try {
    const isPooler =
      connectionString.includes("pooler.supabase.com") ||
      connectionString.includes(":6543") ||
      connectionString.includes("pgbouncer=true");
    const client = postgres(connectionString, {
      prepare: !isPooler, // Disable prepared statements when connecting through Supabase Transaction Pooler / Hyperdrive
      max: isPooler ? 5 : 10,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: connectionString.includes("localhost")
        ? false
        : { rejectUnauthorized: false },
    });
    return drizzle(client, { schema: fullSchema });
  } catch (error) {
    console.warn(
      "Could not connect to live PostgreSQL database. Falling back to in-memory store.",
      error,
    );
    return null;
  }
}

export const db = globalThis._db ?? createDbClient();

if (process.env.NODE_ENV !== "production" && db) {
  globalThis._db = db;
}

export { fullSchema as schema };
