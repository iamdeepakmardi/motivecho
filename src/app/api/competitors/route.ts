import { NextResponse } from "next/server";
import { getCompetitors, createCompetitor } from "@/lib/services/competitors";

export async function GET() {
  try {
    const competitors = await getCompetitors();
    return NextResponse.json({ success: true, data: competitors });
  } catch (error) {
    console.error("GET /api/competitors error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch competitors" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.name || !body.domain || !body.industry) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 },
      );
    }

    const competitor = await createCompetitor({
      name: body.name,
      domain: body.domain,
      industry: body.industry,
      monitoringFrequency: body.monitoringFrequency,
    });

    return NextResponse.json(
      { success: true, data: competitor },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/competitors error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create competitor" },
      { status: 500 },
    );
  }
}
