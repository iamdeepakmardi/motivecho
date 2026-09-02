import { NextResponse } from "next/server";
import { resetAndSeedDatabase } from "@/lib/db/seed";
import { clearChangesMemory } from "@/lib/services/changes";
import { clearCompetitorsMemory } from "@/lib/services/competitors";

export async function POST() {
  try {
    clearChangesMemory();
    clearCompetitorsMemory();
    await resetAndSeedDatabase();
    return NextResponse.json({
      success: true,
      message: "Database and services reset successfully to fresh baseline.",
    });
  } catch (error: any) {
    console.error("POST /api/reset error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to reset database",
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  return POST();
}
