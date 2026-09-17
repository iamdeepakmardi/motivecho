import { NextResponse } from "next/server";
import { getGlobalDomains, syncGlobalDomainPage } from "@/lib/services/vault";
import { requireAdmin } from "@/lib/auth/server";
import { adminErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const domains = await getGlobalDomains();
    const activeDomains = domains.filter((d) => d.status === "active");

    const syncSummaries: Array<{
      domain: string;
      success: boolean;
      hasChange: boolean;
      durationMs: number;
    }> = [];

    // Run sync on active domains with small concurrency to avoid blocking worker isolate
    for (const dom of activeDomains) {
      try {
        const res = await syncGlobalDomainPage(dom.domain, "/", "homepage");
        syncSummaries.push({
          domain: dom.domain,
          success: res.success,
          hasChange: res.hasChange,
          durationMs: res.durationMs,
        });
      } catch (err) {
        syncSummaries.push({
          domain: dom.domain,
          success: false,
          hasChange: false,
          durationMs: 0,
        });
      }
    }

    const changesFound = syncSummaries.filter((s) => s.hasChange).length;
    return NextResponse.json({
      success: true,
      message: `Batch sync complete: scanned ${syncSummaries.length} active sites. Recorded ${changesFound} changes.`,
      data: {
        totalSites: syncSummaries.length,
        changesFound,
        summaries: syncSummaries,
      },
    });
  } catch (error: unknown) {
    return adminErrorResponse(error, "Failed to execute batch sync");
  }
}
