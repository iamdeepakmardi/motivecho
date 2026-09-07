import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { createProCheckoutSession, PRO_PLAN_CONFIG } from "@/lib/payments/dodo";
import { enforceRateLimit } from "@/lib/security/rate-limiter";

export async function POST(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Rate limit checkout session creations: max 10 per 10 minutes per user
    const rl = enforceRateLimit(request, {
      limit: 10,
      windowMs: 10 * 60 * 1000,
      keyPrefix: "checkout_create",
      customKey: `checkout:${session.user.id}`,
    });

    if (rl.limited && rl.response) {
      return rl.response;
    }

    const body = await request.json().catch(() => ({}));
    const { returnUrl } = body;

    const origin =
      request.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.APP_URL ||
      "http://localhost:3000";

    const effectiveReturnUrl =
      returnUrl ||
      `${origin}/app/settings?billing_success=true&session_id={CHECKOUT_SESSION_ID}`;

    const { checkoutUrl, sessionId } = await createProCheckoutSession({
      userId: session.user.id,
      userEmail: session.user.email,
      userName: session.user.name,
      orgId: session.user.orgId,
      returnUrl: effectiveReturnUrl,
    });

    return NextResponse.json({
      success: true,
      data: {
        checkoutUrl,
        sessionId,
        plan: PRO_PLAN_CONFIG,
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to initialize Dodo checkout session";
    console.error("[POST /api/billing/checkout] Error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
