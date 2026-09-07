import { NextResponse } from "next/server";
import { syncGlobalDomainSitemap } from "@/lib/services/vault";
import { requireAdmin } from "@/lib/auth/server";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ domain: string }> },
) {
  try {
    await requireAdmin(request);
    const { domain } = await params;
    const cleanDomain = decodeURIComponent(domain).toLowerCase().trim();

    let customSitemapUrl: string | undefined;
    try {
      const body = await request.json();
      if (body?.customSitemapUrl) customSitemapUrl = body.customSitemapUrl;
      if (body?.siteXml) customSitemapUrl = body.siteXml;
      if (body?.sitemapUrl) customSitemapUrl = body.sitemapUrl;
    } catch {}

    const result = await syncGlobalDomainSitemap(cleanDomain, customSitemapUrl);

    return NextResponse.json({
      success: true,
      data: result,
      message: `Discovered and persisted ${result.count} routes from site.xml / sitemaps for ${cleanDomain}`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to sync sitemap";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
