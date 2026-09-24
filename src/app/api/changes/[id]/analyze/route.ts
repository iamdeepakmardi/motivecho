import { NextResponse } from "next/server";
import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { analyzeChangeMotive } from "@/lib/ai/gemini";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profile = await getUserProfile(user.id, user.email);
  if (profile?.subscriptionStatus !== "active") {
    return NextResponse.json(
      {
        error: "Active subscription required to generate AI motive analysis.",
        code: "SUBSCRIPTION_REQUIRED",
      },
      { status: 403 },
    );
  }

  const { id: changeId } = await params;

  try {
    // 1. Fetch change details
    const change = await prisma.change.findUnique({
      where: { id: changeId },
      include: {
        domain: true,
        page: true,
      },
    });

    if (!change) {
      return NextResponse.json({ error: "Change not found" }, { status: 404 });
    }

    // 2. Multi-tenant check: User must actively track this domain
    const tracker = await prisma.trackedDomain.findUnique({
      where: {
        userId_domainId: {
          userId: user.id,
          domainId: change.domainId,
        },
      },
    });

    if (!tracker || tracker.removedAt) {
      return NextResponse.json(
        { error: "You must track this competitor to analyze this change." },
        { status: 403 },
      );
    }

    // 3. Check if user already has an analysis for this change
    const existing = await prisma.userAnalysis.findUnique({
      where: {
        userId_changeId: {
          userId: user.id,
          changeId,
        },
      },
    });

    if (existing) {
      return NextResponse.json({ analysis: existing });
    }

    const added = (change.addedLines as string[]) || [];
    const removed = (change.removedLines as string[]) || [];

    // 3. Run Gemini motive decoding
    const aiResult = await analyzeChangeMotive({
      competitorName: change.domain.name,
      domain: change.domain.canonicalDomain,
      url: change.page.url,
      pageType: change.page.pageType,
      addedLines: added,
      removedLines: removed,
      relevancePrompt: tracker?.relevancePrompt || undefined,
    });

    if (
      aiResult.relevanceScore !== undefined &&
      change.relevanceScore === null
    ) {
      await prisma.change.update({
        where: { id: change.id },
        data: {
          relevanceScore: aiResult.relevanceScore,
          relevanceReason: aiResult.relevanceReason || null,
        },
      });
    }

    // 4. Save to UserAnalysis (user-scoped)
    const analysis = await prisma.userAnalysis.create({
      data: {
        userId: user.id,
        changeId: change.id,
        threatScore: aiResult.threatScore,
        motiveDecoded: aiResult.motiveDecoded,
        salesCounterScript: aiResult.salesCounterScript,
        counterMove: aiResult.counterMove,
        aiExplanation: aiResult.aiExplanation,
        whyItMatters: aiResult.whyItMatters,
        recommendedAction: aiResult.recommendedAction,
      },
    });

    return NextResponse.json({ analysis });
  } catch (error: any) {
    console.error("[API analyze] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to analyze change" },
      { status: 500 },
    );
  }
}
