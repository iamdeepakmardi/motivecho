import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { MemoryCache } from "@/lib/cache/memory-cache";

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
        const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
        if (supabase && session.user.orgId) {
          try {
            const { data: org } = await supabase
              .from("organizations")
              .select("id, name, tier, onboarding_completed, industry")
              .eq("id", session.user.orgId)
              .maybeSingle();
            if (org) {
              orgDetails = {
                id: org.id,
                name: org.name,
                tier: org.tier,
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
                tier: org.tier,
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

        return {
          user: { ...session.user, emailVerified },
          organization: orgDetails || {
            id: session.user.orgId,
            name: "Workspace",
            tier: "pro",
          },
        };
      },
      30, // 30s TTL
      [`user:${session.user.id}`],
    );

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch session";
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
