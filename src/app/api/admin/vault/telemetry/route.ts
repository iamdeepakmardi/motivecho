import { NextResponse } from "next/server";
import { getVaultCrawlerHealth } from "@/lib/services/vault";
import { requireAdmin } from "@/lib/auth/server";
import { adminErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const health = await getVaultCrawlerHealth();
    return NextResponse.json({ success: true, data: health });
  } catch (err: unknown) {
    return adminErrorResponse(err, "Failed to load crawler telemetry");
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin(request);

    const crawlerUrl =
      process.env.INTERNAL_CRAWLER_URL ||
      "https://motivecho-crawler.deepakmardi22.workers.dev";

    // Forward a manual trigger to the Cloudflare Worker
    try {
      const res = await fetch(`${crawlerUrl}/trigger`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.CRAWLER_SECRET
            ? { Authorization: `Bearer ${process.env.CRAWLER_SECRET}` }
            : {}),
        },
        body: JSON.stringify({
          source: "admin-manual-trigger",
          timestamp: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (res.ok) {
        return NextResponse.json({
          success: true,
          message:
            "Crawl run triggered successfully. Jobs dispatched to crawl-jobs-queue.",
        });
      } else {
        const text = await res.text().catch(() => "");
        return NextResponse.json(
          {
            success: false,
            error: `Worker responded with ${res.status}: ${text.slice(0, 200)}`,
          },
          { status: 502 },
        );
      }
    } catch (fetchErr: any) {
      // Worker unreachable — still return a useful response
      console.warn(
        "[/api/admin/vault/telemetry POST] Worker fetch failed:",
        fetchErr?.message,
      );
      return NextResponse.json(
        {
          success: false,
          error: `Could not reach crawler worker at ${crawlerUrl}. It may be sleeping or temporarily unavailable.`,
        },
        { status: 503 },
      );
    }
  } catch (err: unknown) {
    return adminErrorResponse(err, "Failed to trigger crawl");
  }
}
