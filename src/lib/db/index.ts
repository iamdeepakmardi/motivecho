import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import * as relations from "./relations";

const connectionString = process.env.DATABASE_URL;

// Global singleton client for serverless / edge reuse
declare global {
  // eslint-disable-next-line no-var
  var _db: ReturnType<typeof drizzle<typeof fullSchema>> | undefined;
}

const fullSchema = { ...schema, ...relations };

function createDbClient() {
  if (!connectionString || connectionString.includes("localhost:5432/competitor_radar") && !process.env.ENABLE_LOCAL_PG) {
    return null;
  }

  try {
    const client = postgres(connectionString, {
      prepare: false, // Recommended for serverless / transaction poolers like Hyperdrive/Supavisor
      max: 10,
    });
    return drizzle(client, { schema: fullSchema });
  } catch (error) {
    console.warn("Could not connect to live PostgreSQL database. Falling back to in-memory store.", error);
    return null;
  }
}

export const db = globalThis._db ?? createDbClient();

if (process.env.NODE_ENV !== "production" && db) {
  globalThis._db = db;
}

export { fullSchema as schema };
