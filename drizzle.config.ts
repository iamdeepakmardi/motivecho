import { defineConfig } from "drizzle-kit";
import { config } from "dotenv";

config({ path: ".env" });
config({ path: ".env.local", override: true });

const rawUrl = process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/competitor_radar";
// Drizzle kit DDL operations require session mode (port 5432) rather than Supabase PgBouncer transaction mode (port 6543)
const dbUrl = rawUrl.replace(":6543", ":5432").replace("?pgbouncer=true", "");

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: dbUrl,
  },
});

