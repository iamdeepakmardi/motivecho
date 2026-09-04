import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { isProduction } from "@/lib/production";

export async function GET() {
  const startTime = Date.now();
  const checks: Record<string, string> = {};

  if (db) {
    try {
      const { withDbTimeout } = await import("@/lib/db");
      const ok = await withDbTimeout(db.execute(sql`SELECT 1`), 1500, null);
      checks.database = ok ? "connected" : "timeout";
    } catch {
      checks.database = "error";
    }
  } else {
    checks.database = isProduction() ? "disconnected" : "in-memory";
  }

  if (checks.database !== "connected") {
    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    if (supabase) {
      try {
        const { error } = await supabase.from("organizations").select("id").limit(1);
        if (!error) {
          checks.database = "connected";
        }
      } catch {
        // keep previous status
      }
    }
  }

  checks.gemini = process.env.GEMINI_API_KEY ? "configured" : "missing";
  checks.email =
    process.env.RESEND_API_KEY &&
    !process.env.RESEND_API_KEY.startsWith("re_123456")
      ? "configured"
      : "missing";
  checks.storage =
    process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
      ? "configured"
      : "missing";
  checks.redis =
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
      ? "configured"
      : "fallback-memory";
  checks.sessionSecret =
    process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32
      ? "configured"
      : "missing";

  const isDbHealthy =
    checks.database === "connected" ||
    (!isProduction() && checks.database === "in-memory");

  const isHealthy =
    isDbHealthy && (!isProduction() || checks.sessionSecret === "configured");

  return NextResponse.json(
    {
      status: isHealthy ? "healthy" : "degraded",
      service: "competitor-radar-api",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
      checks,
      responseTimeMs: Date.now() - startTime,
    },
    { status: isHealthy ? 200 : 503 },
  );
}
