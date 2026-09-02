import { NextRequest, NextResponse } from "next/server";
import { discoverCompetitorRoutes } from "@/lib/services/crawler/sitemap";
import { getCompetitorById } from "@/lib/services/competitors";
import { getServerSession } from "@/lib/auth/server";
import { enforceRateLimit } from "@/lib/security/rate-limiter";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (session.user.role === "viewer") {
      return NextResponse.json(
        { success: false, error: "Read-only access" },
        { status: 403 },
      );
    }

    const rl = enforceRateLimit(request, {
      limit: 5,
      windowMs: 60 * 1000,
      keyPrefix: "discover",
      customKey: `discover:${session.user.orgId}`,
    });
    if (rl.limited && rl.response) return rl.response;

    const { id: competitorId } = await params;

    const comp = await getCompetitorById(competitorId, session.user.orgId);
    if (!comp) {
      return NextResponse.json(
        { success: false, error: "Competitor not found" },
        { status: 404 },
      );
    }

    let domain = comp.domain;
    try {
      const body = await request.json();
      if (body?.domain) domain = body.domain;
    } catch {
      // json body optional
    }

    const discoveredRoutes = await discoverCompetitorRoutes(domain, 12);

    return NextResponse.json({
      success: true,
      data: {
        domain,
        routes: discoveredRoutes,
        count: discoveredRoutes.length,
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to discover competitor sitemap routes";
    console.error("POST /api/competitors/[id]/discover error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
