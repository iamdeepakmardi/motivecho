import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { createCustomerPortalSession } from "@/lib/payments/dodo";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const orgId = session.user.orgId;
    let customerId: string | null = null;

    // 1. Check Supabase first
    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    if (supabase) {
      try {
        const { data: org } = await supabase
          .from("organizations")
          .select("dodo_customer_id")
          .eq("id", orgId)
          .maybeSingle();
        if (org?.dodo_customer_id) {
          customerId = org.dodo_customer_id;
        }
      } catch (sbErr) {
        console.warn("[Billing Portal] Supabase customer lookup notice:", sbErr);
      }
    }

    // 2. Fallback to Drizzle
    if (!customerId && db) {
      const org = await withDbTimeout(
        db.query.organizations.findFirst({
          where: eq(schema.organizations.id, orgId),
          columns: { dodoCustomerId: true },
        }),
        2000,
        null,
      );
      if (org?.dodoCustomerId) {
        customerId = org.dodoCustomerId;
      }
    }

    if (!customerId) {
      return NextResponse.json(
        {
          success: false,
          error:
            "No active Dodo Payments customer profile found. Please upgrade to Pro to establish your billing portal.",
        },
        { status: 404 },
      );
    }

    const { portalUrl } = await createCustomerPortalSession(customerId);

    return NextResponse.json({
      success: true,
      data: {
        portalUrl,
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to create Dodo customer portal session";
    console.error("[POST /api/billing/portal] Error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
