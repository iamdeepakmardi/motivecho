import { NextResponse } from "next/server";
import { resetAndSeedDatabase } from "@/lib/db/seed";
import { clearChangesMemory } from "@/lib/services/changes";
import { clearCompetitorsMemory } from "@/lib/services/competitors";
import { clearInsightsMemory } from "@/lib/services/insights";
import { isProduction } from "@/lib/production";

const ADMIN_RESET_KEY = process.env.ADMIN_RESET_KEY || "";

function isResetAuthorized(request: Request): boolean {
  if (!ADMIN_RESET_KEY || ADMIN_RESET_KEY.length < 32) {
    return false;
  }

  const authHeader = request.headers.get("Authorization");
  if (authHeader && authHeader === `Bearer ${ADMIN_RESET_KEY}`) {
    return true;
  }

  const resetHeader = request.headers.get("x-admin-reset-key");
  return resetHeader === ADMIN_RESET_KEY;
}

export async function POST(request: Request) {
  // Completely disabled in production
  if (isProduction()) {
    return NextResponse.json(
      { success: false, error: "Reset endpoint is disabled in production." },
      { status: 403 },
    );
  }

  if (!isResetAuthorized(request)) {
    return NextResponse.json(
      {
        success: false,
        error: "Reset operation is restricted. Provide a valid ADMIN_RESET_KEY (min 32 chars).",
      },
      { status: 403 },
    );
  }

  try {
    clearChangesMemory();
    clearCompetitorsMemory();
    clearInsightsMemory();
    await resetAndSeedDatabase();
    return NextResponse.json({
      success: true,
      message: "Database and services reset successfully to fresh baseline.",
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to reset database";
    console.error("POST /api/reset error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
