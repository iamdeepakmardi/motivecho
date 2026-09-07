import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { PRO_PLAN_CONFIG } from "@/lib/payments/dodo";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const orgId = session.user.orgId;
    let orgData: any = null;
    let competitorCount = 0;
    let transactions: any[] = [];

    // 1. Supabase attempt
    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    if (supabase) {
      try {
        const { data: org } = await supabase
          .from("organizations")
          .select("*")
          .eq("id", orgId)
          .maybeSingle();
        if (org) orgData = org;

        const { count } = await supabase
          .from("competitors")
          .select("id", { count: "exact", head: true })
          .eq("org_id", orgId);
        competitorCount = count || 0;

        const { data: txns } = await supabase
          .from("billing_transactions")
          .select("*")
          .eq("org_id", orgId)
          .order("created_at", { ascending: false })
          .limit(10);
        if (txns) transactions = txns;
      } catch (sbErr) {
        console.warn("[Billing Subscription] Supabase query notice:", sbErr);
      }
    }

    // 2. Drizzle fallback
    if (!orgData && db) {
      try {
        const org = await withDbTimeout(
          db.query.organizations.findFirst({
            where: eq(schema.organizations.id, orgId),
          }),
          2000,
          null,
        );
        if (org) orgData = org;

        const comps = await withDbTimeout(
          db.query.competitors.findMany({
            where: eq(schema.competitors.orgId, orgId),
            columns: { id: true },
          }),
          2000,
          [],
        );
        competitorCount = comps?.length || 0;

        const txns = await withDbTimeout(
          db.query.billingTransactions.findMany({
            where: eq(schema.billingTransactions.orgId, orgId),
            orderBy: [desc(schema.billingTransactions.createdAt)],
            limit: 10,
          }),
          2000,
          [],
        );
        if (txns) transactions = txns;
      } catch (dbErr) {
        console.warn("[Billing Subscription] Drizzle fallback notice:", dbErr);
      }
    }

    const tier = (orgData?.tier?.toLowerCase() === "pro" ? "pro" : "free") as
      | "free"
      | "pro";
    const subscriptionStatus = orgData?.subscription_status || orgData?.subscriptionStatus || "free";
    const dodoCustomerId = orgData?.dodo_customer_id || orgData?.dodoCustomerId || null;
    const dodoSubscriptionId = orgData?.dodo_subscription_id || orgData?.dodoSubscriptionId || null;
    const currentPeriodEnd = orgData?.current_period_end || orgData?.currentPeriodEnd || null;
    const cancelAtPeriodEnd = orgData?.cancel_at_period_end ?? orgData?.cancelAtPeriodEnd ?? false;
    const vaultUnlockedUntil = orgData?.vault_unlocked_until || orgData?.vaultUnlockedUntil || null;

    const isVaultUnlocked =
      tier === "pro" ||
      (vaultUnlockedUntil && new Date(vaultUnlockedUntil) > new Date());

    const maxCompetitorsLimit =
      tier === "pro" ? PRO_PLAN_CONFIG.maxCompetitors : 3;

    return NextResponse.json({
      success: true,
      data: {
        tier,
        status: subscriptionStatus,
        dodoCustomerId,
        dodoSubscriptionId,
        currentPeriodEnd,
        cancelAtPeriodEnd,
        vaultUnlockedUntil,
        isVaultUnlocked,
        competitorCount,
        maxCompetitorsLimit,
        hasCustomerPortal: !!dodoCustomerId,
        proConfig: PRO_PLAN_CONFIG,
        recentTransactions: transactions.map((t) => ({
          id: t.id,
          amount: (t.amount / 100).toFixed(2),
          currency: t.currency || "USD",
          status: t.status || "succeeded",
          invoiceUrl: t.invoice_url || t.invoiceUrl,
          createdAt: t.created_at || t.createdAt,
        })),
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to fetch subscription status";
    console.error("[GET /api/billing/subscription] Error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
