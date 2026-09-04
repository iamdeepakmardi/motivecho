import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, desc, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/server";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    if (db) {
      // Fetch organizations
      const orgs = await db.query.organizations.findMany({
        orderBy: [desc(schema.organizations.createdAt)],
      });

      // Aggregate counts: competitors, members, pages
      const [allCompetitors, allUsers, allPages] = await Promise.all([
        db.query.competitors.findMany({
          columns: { id: true, orgId: true },
        }),
        db.query.users.findMany({
          columns: { id: true, orgId: true, email: true },
        }),
        db.query.competitorPages.findMany({
          columns: { id: true, competitorId: true },
        }),
      ]);

      // Map competitorId to orgId
      const compOrgMap = new Map<string, string>();
      allCompetitors.forEach((c) => {
        if (c.orgId) compOrgMap.set(c.id, c.orgId);
      });

      // Aggregate metrics per org
      const data = orgs.map((org) => {
        const compCount = allCompetitors.filter((c) => c.orgId === org.id).length;
        const userCount = allUsers.filter((u) => u.orgId === org.id).length;
        const pageCount = allPages.filter((p) => compOrgMap.get(p.competitorId) === org.id).length;

        // Find primary owner
        const owner = allUsers.find((u) => u.orgId === org.id);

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

    if (db) {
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

      // If tenant is suspended, invalidate all member session tokens immediately
      if (status === "suspended") {
        await db
          .update(schema.users)
          .set({ tokenVersion: sql`${schema.users.tokenVersion} + 1` })
          .where(eq(schema.users.orgId, orgId));
      }

      // Log to audit trail
      try {
        await db.insert(schema.auditLogs).values({
          id: `audit-org-${Date.now()}`,
          orgId,
          userId: session.user.id,
          action: "tenant.updated",
          actorEmail: session.user.email,
          targetType: "organization",
          targetId: orgId,
          details: {
            updatedFields: { tier, status, maxCompetitorsLimit, vaultUnlockedUntil },
            suspendedTokensRevoked: status === "suspended",
          },
          ipAddress: request.headers.get("cf-connecting-ip") || "127.0.0.1",
          userAgent: request.headers.get("user-agent") || "Admin Console",
        });
      } catch (logErr) {
        console.warn("[Admin Tenant PATCH] Audit log write fallback:", logErr);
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
