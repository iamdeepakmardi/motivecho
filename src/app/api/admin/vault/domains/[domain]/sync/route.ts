import { NextResponse } from "next/server";
import { syncGlobalDomainPage, syncGlobalDomainAllPages } from "@/lib/services/vault";
import { requireAdmin } from "@/lib/auth/server";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ domain: string }> },
) {
  try {
    await requireAdmin(request);
    const { domain } = await params;
    const cleanDomain = decodeURIComponent(domain).toLowerCase().trim();

    let body: any = {};
    try {
      body = await request.json();
    } catch {}

    // If specific page requested
    if (body.path || body.url) {
      const pageTarget = body.url || body.path;
      const result = await syncGlobalDomainPage(cleanDomain, pageTarget, body.pageType);
      return NextResponse.json({
        success: true,
        message: result.hasChange
          ? `Sync completed: Recorded detected change "${result.changeTitle}" for ${pageTarget}`
          : result.isInitialBaseline
            ? `Sync completed: Initial baseline snapshot captured for ${pageTarget}`
            : `Sync completed: No changes detected on ${pageTarget}`,
        data: result,
      });
    }

    // Otherwise sync all pages (up to 8 pages per run)
    const maxPages = typeof body.maxPages === "number" ? body.maxPages : 8;
    const result = await syncGlobalDomainAllPages(cleanDomain, maxPages);

    return NextResponse.json({
      success: true,
      message: `Sync finished for ${cleanDomain}: crawled ${result.crawledCount} pages, found ${result.changesFound} changes.`,
      data: result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to execute domain sync";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
