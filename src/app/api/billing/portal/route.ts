import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { createCustomerPortalSession } from "@/lib/payments/dodo";

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { dodoCustomerId: true },
    });

    if (!dbUser?.dodoCustomerId) {
      return NextResponse.json(
        { error: "No active subscription customer found" },
        { status: 400 },
      );
    }

    const portal = await createCustomerPortalSession(dbUser.dodoCustomerId);
    return NextResponse.json({ portalUrl: portal.portalUrl });
  } catch (error: any) {
    console.error("[API portal] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create portal session" },
      { status: 500 },
    );
  }
}
