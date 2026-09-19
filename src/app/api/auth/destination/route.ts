import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const authUser = await getAuthenticatedUser();
    if (!authUser) {
      return NextResponse.json({ destination: "/app/overview" });
    }

    const trackedCount = await prisma.trackedDomain.count({
      where: { userId: authUser.id },
    });

    // If first-time user (has never tracked any competitor domains), route to onboarding.
    // Otherwise, route to dashboard (/app/overview).
    return NextResponse.json({
      destination: trackedCount === 0 ? "/onboarding" : "/app/overview",
      trackedCount,
    });
  } catch (error) {
    console.error("[Auth Destination] Error checking tracked count:", error);
    return NextResponse.json({ destination: "/app/overview" });
  }
}
