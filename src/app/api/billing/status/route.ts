import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        subscriptionStatus: true,
        plan: true,
      },
    });

    const status = dbUser?.subscriptionStatus || "none";
    const isSubscribed = status === "active";

    return NextResponse.json({
      subscriptionStatus: status,
      plan: dbUser?.plan || "free",
      isSubscribed,
    });
  } catch (error: any) {
    console.error("[Billing Status] Error querying user status:", error);
    return NextResponse.json(
      { error: "Failed to query subscription status" },
      { status: 500 },
    );
  }
}
