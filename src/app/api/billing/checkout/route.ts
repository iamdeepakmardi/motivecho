import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import {
  createProCheckoutSession,
  type BillingInterval,
} from "@/lib/payments/dodo";

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const returnUrl =
      typeof body?.returnUrl === "string" && body.returnUrl.trim()
        ? body.returnUrl.trim()
        : undefined;

    const billingInterval: BillingInterval =
      body?.billingInterval === "year" ? "year" : "month";

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
    });

    const session = await createProCheckoutSession({
      userId: user.id,
      userEmail: user.email || dbUser?.email || "",
      userName: dbUser?.name || undefined,
      returnUrl,
      billingInterval,
    });

    return NextResponse.json({ checkoutUrl: session.checkoutUrl });
  } catch (error: any) {
    console.error("[API checkout] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create checkout session" },
      { status: 500 },
    );
  }
}
