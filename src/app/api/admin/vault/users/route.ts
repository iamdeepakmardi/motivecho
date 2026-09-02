import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { addDays } from "date-fns";
import { safeIsoStringOrNull } from "@/lib/utils";
import { requireAdmin } from "@/lib/auth/server";

export interface AdminUserVaultItem {
  id: string;
  name: string;
  email: string;
  orgId: string;
  orgName: string;
  tier: string;
  isVaultUnlocked: boolean;
  vaultUnlockedUntil: string | null;
}

// In-memory runtime users fallback
let runtimeUsers: AdminUserVaultItem[] = [
  {
    id: "user-deepak",
    name: "Deepak Mardi",
    email: "deepak@iamdeepakmardi.xyz",
    orgId: "default-org",
    orgName: "Personal Workspace",
    tier: "pro",
    isVaultUnlocked: true,
    vaultUnlockedUntil: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toISOString(),
  },
];

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    if (db) {
      try {
        const orgs = await db.query.organizations.findMany({
          with: {
            users: true,
          },
        });

        if (orgs && orgs.length > 0) {
          const list: AdminUserVaultItem[] = [];
          for (const org of orgs) {
            const isUnlocked = Boolean(
              org.vaultUnlockedUntil && new Date(org.vaultUnlockedUntil) > new Date()
            );
            if (org.users && org.users.length > 0) {
              for (const u of org.users) {
                list.push({
                  id: u.id,
                  name: u.name,
                  email: u.email,
                  orgId: org.id,
                  orgName: org.name,
                  tier: org.tier,
                  isVaultUnlocked: isUnlocked,
                  vaultUnlockedUntil: safeIsoStringOrNull(org.vaultUnlockedUntil),
                });
              }
            } else {
              list.push({
                id: `org-user-${org.id}`,
                name: org.name,
                email: "admin@" + org.name.toLowerCase().replace(/\s+/g, "") + ".com",
                orgId: org.id,
                orgName: org.name,
                tier: org.tier,
                isVaultUnlocked: isUnlocked,
                vaultUnlockedUntil: safeIsoStringOrNull(org.vaultUnlockedUntil),
              });
            }
          }
          return NextResponse.json({ success: true, data: list });
        }
      } catch (err) {
        console.warn("[AdminUsers] DB query fallback:", err);
      }
    }

    return NextResponse.json({ success: true, data: runtimeUsers });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch users";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const { userId, orgId, action, durationDays = 365 } = body;

    if (!orgId && !userId) {
      return NextResponse.json(
        { success: false, error: "orgId or userId is required" },
        { status: 400 },
      );
    }

    const expiryDate = action === "grant" ? addDays(new Date(), durationDays) : null;

    if (db && orgId) {
      try {
        await db
          .update(schema.organizations)
          .set({
            vaultUnlockedUntil: expiryDate,
          })
          .where(eq(schema.organizations.id, orgId));
      } catch (err) {
        console.warn("[AdminUsers] DB update fallback:", err);
      }
    }

    // Update in-memory
    runtimeUsers = runtimeUsers.map((u) => {
      if ((orgId && u.orgId === orgId) || (userId && u.id === userId)) {
        return {
          ...u,
          isVaultUnlocked: action === "grant",
          vaultUnlockedUntil: expiryDate ? expiryDate.toISOString() : null,
        };
      }
      return u;
    });

    return NextResponse.json({
      success: true,
      message:
        action === "grant"
          ? `Granted Vault Pro access for ${durationDays} days`
          : "Revoked Vault Pro access",
      data: {
        vaultUnlockedUntil: expiryDate ? expiryDate.toISOString() : null,
        isVaultUnlocked: action === "grant",
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update vault access";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
