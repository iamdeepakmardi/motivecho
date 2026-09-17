import { NextResponse } from "next/server";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq } from "drizzle-orm";
import { addDays } from "date-fns";
import { safeIsoStringOrNull } from "@/lib/utils";
import { requireAdmin } from "@/lib/auth/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { adminErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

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
    vaultUnlockedUntil: new Date(
      Date.now() + 1000 * 60 * 60 * 24 * 365,
    ).toISOString(),
  },
];

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    // 1. Primary: Supabase PostgREST (HTTPS fetch - fast and non-blocking in Cloudflare Workers)
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        const [{ data: orgs, error: oErr }, { data: users, error: uErr }] =
          await Promise.all([
            supabase.from("organizations").select("*"),
            supabase.from("users").select("*"),
          ]);

        if (!oErr && orgs && orgs.length > 0) {
          const orgUsersMap = new Map<string, any[]>();
          (users || []).forEach((u: any) => {
            const list = orgUsersMap.get(u.org_id) || [];
            list.push(u);
            orgUsersMap.set(u.org_id, list);
          });

          const list: AdminUserVaultItem[] = [];
          for (const org of orgs) {
            const isUnlocked = Boolean(
              org.vault_unlocked_until &&
              new Date(org.vault_unlocked_until) > new Date(),
            );
            const orgUsers = orgUsersMap.get(org.id) || [];
            if (orgUsers.length > 0) {
              for (const u of orgUsers) {
                list.push({
                  id: u.id,
                  name: u.name,
                  email: u.email,
                  orgId: org.id,
                  orgName: org.name,
                  tier: org.tier,
                  isVaultUnlocked: isUnlocked,
                  vaultUnlockedUntil: safeIsoStringOrNull(
                    org.vault_unlocked_until,
                  ),
                });
              }
            } else {
              list.push({
                id: `org-user-${org.id}`,
                name: org.name,
                email:
                  "admin@" +
                  org.name.toLowerCase().replace(/\s+/g, "") +
                  ".com",
                orgId: org.id,
                orgName: org.name,
                tier: org.tier,
                isVaultUnlocked: isUnlocked,
                vaultUnlockedUntil: safeIsoStringOrNull(
                  org.vault_unlocked_until,
                ),
              });
            }
          }
          return NextResponse.json({ success: true, data: list });
        }
      } catch (sbErr) {
        console.warn("[AdminUsers] Supabase query notice:", sbErr);
      }
    }

    // 2. Secondary: Drizzle live query with fail-fast timeout
    if (db) {
      try {
        const orgs = await withDbTimeout(
          db.query.organizations.findMany({
            with: {
              users: true,
            },
          }),
          2000,
          null,
        );

        if (orgs && orgs.length > 0) {
          const list: AdminUserVaultItem[] = [];
          for (const org of orgs) {
            const isUnlocked = Boolean(
              org.vaultUnlockedUntil &&
              new Date(org.vaultUnlockedUntil) > new Date(),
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
                  vaultUnlockedUntil: safeIsoStringOrNull(
                    org.vaultUnlockedUntil,
                  ),
                });
              }
            } else {
              list.push({
                id: `org-user-${org.id}`,
                name: org.name,
                email:
                  "admin@" +
                  org.name.toLowerCase().replace(/\s+/g, "") +
                  ".com",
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
    return adminErrorResponse(error, "Failed to fetch users");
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

    let targetOrgId = orgId;
    const supabase = getSupabaseAdmin();

    if (!targetOrgId && userId) {
      if (supabase) {
        try {
          const { data: u } = await supabase
            .from("users")
            .select("org_id")
            .eq("id", userId)
            .maybeSingle();
          if (u?.org_id) targetOrgId = u.org_id;
        } catch {}
      }

      if (!targetOrgId && db) {
        try {
          const u = await withDbTimeout(
            db.query.users.findFirst({
              where: eq(schema.users.id, userId),
              columns: { orgId: true },
            }),
            1500,
            null,
          );
          if (u?.orgId) targetOrgId = u.orgId;
        } catch {}
      }
    }

    if (!targetOrgId) {
      return NextResponse.json(
        {
          success: false,
          error: "Could not resolve organization for this user",
        },
        { status: 400 },
      );
    }

    const expiryDate =
      action === "grant" ? addDays(new Date(), durationDays) : null;

    // 1. Update in Supabase PostgREST
    if (supabase && targetOrgId) {
      try {
        await supabase
          .from("organizations")
          .update({
            vault_unlocked_until: expiryDate ? expiryDate.toISOString() : null,
          })
          .eq("id", targetOrgId);
      } catch (sbErr) {
        console.warn("[AdminUsers POST] Supabase update notice:", sbErr);
      }
    }

    // 2. Update in Drizzle if available
    if (db && targetOrgId) {
      try {
        await withDbTimeout(
          db
            .update(schema.organizations)
            .set({
              vaultUnlockedUntil: expiryDate,
            })
            .where(eq(schema.organizations.id, targetOrgId)),
          2000,
          null,
        );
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
    return adminErrorResponse(error, "Failed to update vault access");
  }
}
