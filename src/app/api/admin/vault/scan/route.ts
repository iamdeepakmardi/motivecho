import { NextResponse } from "next/server";
import { runCompetitorCrawl } from "@/lib/services/crawler/engine";
import { requireAdmin } from "@/lib/auth/server";
import { adminErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await requireAdmin(request);

    const body = await request.json();
    const domain = (body.domain || "")
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "")
      .toLowerCase();

    if (!domain) {
      return NextResponse.json(
        { success: false, error: "domain is required" },
        { status: 400 },
      );
    }

    const pageType = (body.pageType || "homepage") as
      | "homepage"
      | "pricing"
      | "features";

    const result = await runCompetitorCrawl({
      competitorId: `vault-${domain.replace(/[^a-zA-Z0-9]/g, "_")}`,
      competitorName: domain,
      domain,
      url: `https://${domain}${pageType === "homepage" ? "" : `/${pageType}`}`,
      pageType: (pageType as any) || "homepage",
      forceScreenshot: false,
    });

    if (result.hasChange && result.change) {
      return NextResponse.json({
        success: true,
        message: `Live crawl completed for ${domain}. New detected change recorded in Radar Vault.`,
        data: {
          domain,
          pageType,
          title: result.change.title,
          impact: result.change.impact,
          detectedAt: result.change.detectedAt,
          hasChange: true,
          durationMs: result.durationMs,
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: result.isInitialBaseline
        ? `Baseline snapshot captured for ${domain}. Future scans will compare against this checkpoint.`
        : `Scan complete for ${domain}. Verified no meaningful visual or content changes.`,
      data: {
        domain,
        pageType,
        hasChange: false,
        durationMs: result.durationMs,
      },
    });
  } catch (error) {
    return adminErrorResponse(error, "Failed to complete domain scan");
  }
}
