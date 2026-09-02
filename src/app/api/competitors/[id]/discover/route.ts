import { NextRequest, NextResponse } from "next/server";
import { discoverCompetitorRoutes } from "@/lib/services/crawler/sitemap";
import { getCompetitorById } from "@/lib/services/competitors";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: competitorId } = await params;
    let domain = "";

    try {
      const body = await request.json();
      domain = body?.domain || "";
    } catch {
      // json body optional
    }

    if (!domain) {
      const comp = await getCompetitorById(competitorId);
      if (comp) {
        domain = comp.domain;
      }
    }

    if (!domain) {
      return NextResponse.json(
        { success: false, error: "Competitor domain required" },
        { status: 400 },
      );
    }

    // Run automated sitemap & navigation crawler
    const discoveredRoutes = await discoverCompetitorRoutes(domain, 12);

    return NextResponse.json({
      success: true,
      data: {
        domain,
        routes: discoveredRoutes,
        count: discoveredRoutes.length,
      },
    });
  } catch (error: any) {
    console.error("POST /api/competitors/[id]/discover error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to discover competitor sitemap routes",
      },
      { status: 500 },
    );
  }
}
