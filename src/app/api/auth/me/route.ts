import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { MemoryCache } from "@/lib/cache/memory-cache";
import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);

    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthenticated" },
        { status: 401 },
      );
    }

    const cacheKey = `auth_me:${session.user.id}`;
    const data = await MemoryCache.getOrSet(
      cacheKey,
      async () => {
        let orgDetails = null;
        const supabase = (
          await import("@/lib/supabase/admin")
        ).getSupabaseAdmin();
        if (supabase && session.user.orgId) {
          try {
            const { data: org } = await supabase
              .from("organizations")
              .select(
                "id, name, tier, onboarding_completed, industry, dodo_customer_id, dodo_subscription_id, subscription_status, current_period_end, vault_unlocked_until, cancel_at_period_end",
              )
              .eq("id", session.user.orgId)
              .maybeSingle();
            if (org) {
              orgDetails = {
                id: org.id,
                name: org.name,
                tier: org.tier || "free",
                subscriptionStatus: org.subscription_status || "free",
                dodoCustomerId: org.dodo_customer_id || null,
                dodoSubscriptionId: org.dodo_subscription_id || null,
                currentPeriodEnd: org.current_period_end || null,
                vaultUnlockedUntil: org.vault_unlocked_until || null,
                cancelAtPeriodEnd: org.cancel_at_period_end ?? false,
                onboardingCompleted: org.onboarding_completed ?? false,
                industry: org.industry ?? undefined,
              };
            }
          } catch (sbErr) {
            console.warn("[Auth Me] Supabase org lookup notice:", sbErr);
          }
        }

        if (!orgDetails && db && session.user.orgId) {
          try {
            const org = await db.query.organizations.findFirst({
              where: eq(schema.organizations.id, session.user.orgId),
            });
            if (org) {
              orgDetails = {
                id: org.id,
                name: org.name,
                tier: org.tier || "free",
                subscriptionStatus: org.subscriptionStatus || "free",
                dodoCustomerId: org.dodoCustomerId || null,
                dodoSubscriptionId: org.dodoSubscriptionId || null,
                currentPeriodEnd: org.currentPeriodEnd
                  ? org.currentPeriodEnd.toISOString()
                  : null,
                vaultUnlockedUntil: org.vaultUnlockedUntil
                  ? org.vaultUnlockedUntil.toISOString()
                  : null,
                cancelAtPeriodEnd: org.cancelAtPeriodEnd ?? false,
                onboardingCompleted: org.onboardingCompleted ?? false,
                industry: org.industry ?? undefined,
              };
            }
          } catch (err) {
            console.warn("Error loading org details for session:", err);
          }
        }

        let emailVerified = true;
        if (db) {
          try {
            const user = await db.query.users.findFirst({
              where: eq(schema.users.id, session.user.id),
              columns: { emailVerified: true },
            });
            emailVerified = user?.emailVerified ?? true;
          } catch {
            // non-critical
          }
        }

        const isPlatformSuperadminOrg =
          session.user.orgId === "platform-superadmin-org";
        if (orgDetails && isPlatformSuperadminOrg) {
          orgDetails.onboardingCompleted = true;
        }

        return {
          user: { ...session.user, emailVerified },
          organization: orgDetails || {
            id: session.user.orgId,
            name: isPlatformSuperadminOrg ? "Platform Governance" : "Workspace",
            tier: isPlatformSuperadminOrg ? "enterprise" : "free",
            subscriptionStatus: isPlatformSuperadminOrg ? "active" : "free",
            onboardingCompleted: isPlatformSuperadminOrg ? true : false,
          },
        };
      },
      30, // 30s TTL
      [`user:${session.user.id}`],
    );

    return NextResponse.json(
      {
        success: true,
        data,
      },
      {
        headers: {
          "Cache-Control":
            "no-store, no-cache, must-revalidate, proxy-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      },
    );
  } catch (error: unknown) {
    return internalErrorResponse(error, "Failed to fetch session");
  }
}
