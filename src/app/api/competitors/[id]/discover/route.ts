import { NextRequest, NextResponse } from "next/server";
import { discoverCompetitorRoutes } from "@/lib/services/crawler/sitemap";
import { getCompetitorById } from "@/lib/services/competitors";
import { getServerSession } from "@/lib/auth/server";
import { enforceRateLimit } from "@/lib/security/rate-limiter";
import { saveGlobalDomainPages } from "@/lib/services/vault";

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
    let customSitemapUrl: string | undefined;
    try {
      const body = await request.json();
      if (body?.domain) domain = body.domain;
      if (body?.sitemapUrl) customSitemapUrl = body.sitemapUrl;
      if (body?.siteXml) customSitemapUrl = body.siteXml;
    } catch {
      // json body optional
    }

    const discoveredRoutes = await discoverCompetitorRoutes(domain, 15, customSitemapUrl);

    // Persist all discovered routes to the Data Moat (globalDomainPages) immediately for future scannings
    if (discoveredRoutes.length > 0) {
      try {
        await saveGlobalDomainPages(
          domain,
          discoveredRoutes.map((r) => ({
            url: r.url,
            path: r.path,
            pageType: r.pageType,
            discoveredVia: r.discoveredVia,
          })),
        );
      } catch (moatErr) {
        console.warn("[Discover Route] Moat route persistence notice:", moatErr);
      }
    }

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
