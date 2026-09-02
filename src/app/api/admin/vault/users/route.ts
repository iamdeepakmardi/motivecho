import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { addDays } from "date-fns";
import { safeIsoStringOrNull } from "@/lib/utils";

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
  {
    id: "user-acme",
    name: "Alex Rivera",
    email: "alex@acme.com",
    orgId: "org-acme",
    orgName: "Acme Corp",
    tier: "free",
    isVaultUnlocked: false,
    vaultUnlockedUntil: null,
  },
  {
    id: "user-growth",
    name: "Sarah Chen",
    email: "sarah@growthlead.io",
    orgId: "org-growthlead",
    orgName: "GrowthLead Labs",
    tier: "pro",
    isVaultUnlocked: false,
    vaultUnlockedUntil: null,
  },
];

export async function GET() {
  try {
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
  } catch (error) {
    console.error("GET /api/admin/vault/users error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch users" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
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
  } catch (error) {
    console.error("POST /api/admin/vault/users error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update vault access" },
      { status: 500 },
    );
  }
}
