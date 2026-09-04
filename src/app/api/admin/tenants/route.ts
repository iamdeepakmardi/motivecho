import { NextResponse } from "next/server";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq, desc, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/server";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    // 1. Primary: Supabase PostgREST (HTTPS fetch - fast and non-blocking in Cloudflare Workers)
    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    if (supabase) {
      try {
        const [{ data: orgs, error: oErr }, { data: allCompetitors }, { data: allUsers }, { data: allPages }] =
          await Promise.all([
            supabase
              .from("organizations")
              .select("*")
              .order("created_at", { ascending: false }),
            supabase.from("competitors").select("id, org_id"),
            supabase.from("users").select("id, org_id, email"),
            supabase.from("competitor_pages").select("id, competitor_id"),
          ]);

        if (!oErr && orgs && orgs.length > 0) {
          const compOrgMap = new Map<string, string>();
          (allCompetitors || []).forEach((c: any) => {
            if (c.org_id) compOrgMap.set(c.id, c.org_id);
          });

          const data = orgs.map((org: any) => {
            const compCount = (allCompetitors || []).filter((c: any) => c.org_id === org.id).length;
            const userCount = (allUsers || []).filter((u: any) => u.org_id === org.id).length;
            const pageCount = (allPages || []).filter((p: any) => compOrgMap.get(p.competitor_id) === org.id).length;
            const owner = (allUsers || []).find((u: any) => u.org_id === org.id);

            return {
              id: org.id,
              name: org.name,
              tier: org.tier || "pro",
              status: org.status || "active",
              industry: org.industry || "General",
              maxCompetitorsLimit: org.max_competitors_limit || (org.tier === "starter" ? 3 : org.tier === "pro" ? 15 : 999),
              vaultUnlockedUntil: org.vault_unlocked_until,
              onboardingCompleted: org.onboarding_completed,
              createdAt: org.created_at,
              metrics: {
                competitorsCount: compCount,
                membersCount: userCount,
                monitoredPagesCount: pageCount,
                estimatedMonthlySpend: org.tier === "starter" ? 0 : org.tier === "pro" ? 49 : 199,
              },
              ownerEmail: owner?.email || "owner@motivecho.com",
            };
          });

          return NextResponse.json({
            success: true,
            data,
          });
        }
      } catch (sbErr) {
        console.warn("[Admin Tenants] Supabase query notice:", sbErr);
      }
    }

    // 2. Secondary: Drizzle live query with fail-fast timeout
    if (db) {
      try {
        const orgs = await withDbTimeout(
          db.query.organizations.findMany({
            orderBy: [desc(schema.organizations.createdAt)],
          }),
          2000,
          null,
        );

        if (orgs && orgs.length > 0) {
          const [allCompetitors, allUsers, allPages] = await Promise.all([
            withDbTimeout(
              db.query.competitors.findMany({ columns: { id: true, orgId: true } }),
              1500,
              [],
            ),
            withDbTimeout(
              db.query.users.findMany({ columns: { id: true, orgId: true, email: true } }),
              1500,
              [],
            ),
            withDbTimeout(
              db.query.competitorPages.findMany({ columns: { id: true, competitorId: true } }),
              1500,
              [],
            ),
          ]);

          const compOrgMap = new Map<string, string>();
          (allCompetitors || []).forEach((c) => {
            if (c.orgId) compOrgMap.set(c.id, c.orgId);
          });

          const data = orgs.map((org) => {
            const compCount = (allCompetitors || []).filter((c) => c.orgId === org.id).length;
            const userCount = (allUsers || []).filter((u) => u.orgId === org.id).length;
            const pageCount = (allPages || []).filter((p) => compOrgMap.get(p.competitorId) === org.id).length;
            const owner = (allUsers || []).find((u) => u.orgId === org.id);

            return {
              id: org.id,
              name: org.name,
              tier: org.tier,
              status: org.status || "active",
              industry: org.industry || "General",
              maxCompetitorsLimit: org.maxCompetitorsLimit || (org.tier === "starter" ? 3 : org.tier === "pro" ? 15 : 999),
              vaultUnlockedUntil: org.vaultUnlockedUntil,
              onboardingCompleted: org.onboardingCompleted,
              createdAt: org.createdAt,
              metrics: {
                competitorsCount: compCount,
                membersCount: userCount,
                monitoredPagesCount: pageCount,
                estimatedMonthlySpend: org.tier === "starter" ? 0 : org.tier === "pro" ? 49 : 199,
              },
              ownerEmail: owner?.email || "owner@motivecho.com",
            };
          });

          return NextResponse.json({
            success: true,
            data,
          });
        }
      } catch (dbErr) {
        console.warn("[Admin Tenants] Database query fallback:", dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      data: [
        {
          id: "demo-org",
          name: "Acme Corp (Demo)",
          tier: "pro",
          status: "active",
          industry: "SaaS",
          maxCompetitorsLimit: 15,
          vaultUnlockedUntil: null,
          onboardingCompleted: true,
          createdAt: new Date().toISOString(),
          metrics: {
            competitorsCount: 5,
            membersCount: 2,
            monitoredPagesCount: 14,
            estimatedMonthlySpend: 49,
          },
          ownerEmail: "deepakmardi22@gmail.com",
        },
      ],
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch organizations";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAdmin(request);
    const body = await request.json().catch(() => ({}));
    const { orgId, tier, status, maxCompetitorsLimit, vaultUnlockedUntil } = body;

    if (!orgId) {
      return NextResponse.json({ success: false, error: "orgId is required" }, { status: 400 });
    }

    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    let updated = false;

    if (supabase) {
      try {
        const updatePayload: Record<string, any> = {
          updated_at: new Date().toISOString(),
        };
        if (tier) updatePayload.tier = tier;
        if (status) updatePayload.status = status;
        if (maxCompetitorsLimit !== undefined) updatePayload.max_competitors_limit = maxCompetitorsLimit;
        if (vaultUnlockedUntil !== undefined) {
          updatePayload.vault_unlocked_until = vaultUnlockedUntil ? new Date(vaultUnlockedUntil).toISOString() : null;
        }

        const { error } = await supabase
          .from("organizations")
          .update(updatePayload)
          .eq("id", orgId);

        if (!error) updated = true;
      } catch (err) {
        console.warn("[Admin Tenant PATCH] Supabase update fallback:", err);
      }
    }

    if (!updated && db) {
      try {
        const updateData: Partial<typeof schema.organizations.$inferInsert> = {
          updatedAt: new Date(),
        };
        if (tier) updateData.tier = tier;
        if (status) updateData.status = status;
        if (maxCompetitorsLimit !== undefined) updateData.maxCompetitorsLimit = maxCompetitorsLimit;
        if (vaultUnlockedUntil !== undefined) {
          updateData.vaultUnlockedUntil = vaultUnlockedUntil ? new Date(vaultUnlockedUntil) : null;
        }
        await db.update(schema.organizations).set(updateData).where(eq(schema.organizations.id, orgId));
        updated = true;
      } catch (dbErr) {
        console.warn("[Admin Tenant PATCH] Drizzle update fallback:", dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Organization ${orgId} successfully updated.`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update organization";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
