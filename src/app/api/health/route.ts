import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

export async function GET() {
  const startTime = Date.now();
  let dbStatus = "disconnected";

  if (db) {
    try {
      await db.execute(sql`SELECT 1`);
      dbStatus = "connected";
    } catch {
      dbStatus = "error";
    }
  } else {
    dbStatus = "in-memory";
  }

  const isHealthy = dbStatus === "connected" || dbStatus === "in-memory";

  return NextResponse.json(
    {
      status: isHealthy ? "healthy" : "degraded",
      service: "competitor-radar-api",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
      database: dbStatus,
      responseTimeMs: Date.now() - startTime,
    },
    { status: isHealthy ? 200 : 503 },
  );
}
