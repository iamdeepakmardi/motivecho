import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: domainId } = await params;

  try {
    const body = await request.json();
    const { relevancePrompt, relevanceThreshold } = body;

    const updated = await prisma.trackedDomain.update({
      where: {
        userId_domainId: {
          userId: user.id,
          domainId,
        },
      },
      data: {
        relevancePrompt:
          typeof relevancePrompt === "string"
            ? relevancePrompt.trim() || null
            : undefined,
        relevanceThreshold:
          typeof relevanceThreshold === "number"
            ? Math.max(0, Math.min(100, Math.round(relevanceThreshold)))
            : undefined,
      },
    });

    return NextResponse.json({ success: true, tracking: updated });
  } catch (error: any) {
    console.error("[API domains/alert-rules] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update alert rules" },
      { status: 400 },
    );
  }
}
