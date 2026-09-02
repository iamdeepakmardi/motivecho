import { NextResponse } from "next/server";
import { getInsights, generateInsights } from "@/lib/services/insights";

export async function GET() {
  try {
    const insights = await getInsights();
    return NextResponse.json({ success: true, data: insights });
  } catch (error) {
    console.error("GET /api/insights error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch insights" },
      { status: 500 },
    );
  }
}

export async function POST() {
  try {
    const insights = await generateInsights();
    return NextResponse.json(
      { success: true, data: insights },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/insights error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to generate insights" },
      { status: 500 },
    );
  }
}
