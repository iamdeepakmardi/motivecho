import { NextResponse } from "next/server";
import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { triggerWorkerCrawl } from "@/lib/services/pages";

export const dynamic = "force-dynamic";

/**
 * POST /api/domains/[id]/pages/[pageId]/recrawl
 * Triggers an immediate fresh crawl and visual snapshot capture for an active surface.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; pageId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profile = await getUserProfile(user.id, user.email);
  if (profile?.subscriptionStatus !== "active") {
    return NextResponse.json(
      {
        error:
          "Active subscription required. Please subscribe to Pro to recrawl surfaces.",
        code: "SUBSCRIPTION_REQUIRED",
      },
      { status: 403 },
    );
  }

  const { id: domainId, pageId } = await params;

  try {
    const page = await prisma.page.findUnique({
      where: { id: pageId },
      include: {
        domain: {
          include: {
            trackedBy: {
              where: { userId: user.id, removedAt: null },
            },
          },
        },
      },
    });

    if (
      !page ||
      page.domainId !== domainId ||
      !page.domain.trackedBy ||
      page.domain.trackedBy.length === 0
    ) {
      return NextResponse.json(
        { error: "Page not found or not monitored on your radar" },
        { status: 404 },
      );
    }

    // Mark as in-flight crawling
    await prisma.page.update({
      where: { id: pageId },
      data: { lastCrawlStatus: "crawling" },
    });

    // Force fresh visual snapshot by omitting previousHash
    const crawlRes = await triggerWorkerCrawl({
      domainId: page.domain.id,
      canonicalDomain: page.domain.canonicalDomain,
      domainName: page.domain.name,
      pageId: page.id,
      url: page.url,
      pageType: page.pageType,
    });

    if (!crawlRes.success) {
      return NextResponse.json(
        {
          error:
            crawlRes.error ||
            "Failed to dispatch crawl to crawler worker. Queued for scheduled run.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      message: `Fresh capture initiated for ${page.url}`,
    });
  } catch (error: any) {
    console.error("[API recrawl page] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to trigger recrawl" },
      { status: 500 },
    );
  }
}
