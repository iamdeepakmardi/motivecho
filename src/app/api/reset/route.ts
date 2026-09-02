import { NextResponse } from "next/server";
import { resetAndSeedDatabase } from "@/lib/db/seed";
import { clearChangesMemory } from "@/lib/services/changes";
import { clearCompetitorsMemory } from "@/lib/services/competitors";
import { clearInsightsMemory } from "@/lib/services/insights";

const ADMIN_RESET_KEY =
  process.env.ADMIN_RESET_KEY || process.env.INTERNAL_API_SECRET || "";

function isResetAuthorized(request: Request): boolean {
  // In development, allow reset freely unless an explicit reset key is configured
  if (process.env.NODE_ENV !== "production" && !ADMIN_RESET_KEY) {
    return true;
  }

  const authHeader = request.headers.get("Authorization");
  if (authHeader && authHeader === `Bearer ${ADMIN_RESET_KEY}`) {
    return true;
  }

  const resetHeader = request.headers.get("x-admin-reset-key");
  if (resetHeader && resetHeader === ADMIN_RESET_KEY) {
    return true;
  }

  return false;
}

export async function POST(request: Request) {
  if (!isResetAuthorized(request)) {
    return NextResponse.json(
      {
        success: false,
        error:
          "Reset operation is restricted. Provide a valid ADMIN_RESET_KEY.",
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
      {
        success: false,
        error: message,
      },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return POST(request);
}
