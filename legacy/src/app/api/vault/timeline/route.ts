import { NextResponse } from "next/server";
import { getDomainTimeline, getGlobalDomains } from "@/lib/services/vault";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { getServerSession } from "@/lib/auth/server";
import { MemoryCache } from "@/lib/cache/memory-cache";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

/**
 * GET /api/vault/timeline?domain=stripe.com&competitorId=...
 *
 * Returns historical timeline for a domain from the Global Radar Vault.
 * Applies paywall gating:
 * - Free users: see recent changes / changes after competitor creation date. Older changes are locked.
 * - Vault Pro users (vaultUnlockedUntil > now): see full 1-year history.
 *
 * NOTE: Gated per-user timeline responses MUST NEVER be stored in shared edge cache.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const domain = searchParams.get("domain");

    // Case 1: Directory listing of all tracked domains (public metadata)
    if (!domain) {
      const allDomains = await MemoryCache.getOrSet(
        "vault_global_domains",
        () => getGlobalDomains(),
        60, // 60s TTL
        ["vault_domains"],
      );
      return NextResponse.json(
        { success: true, data: allDomains },
        {
          headers: {
            "Cache-Control":
              "public, max-age=30, s-maxage=60, stale-while-revalidate=120",
          },
        },
      );
    }

    // Case 2: Specific domain timeline (strictly gated by session & org)
    const cleanDomain = domain
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "")
      .toLowerCase();
    const competitorId = searchParams.get("competitorId");

    let isVaultUnlocked = false;
    let competitorCreatedAt: Date | null = null;

    // Check organization tier / vault access strictly from authenticated session
    const session = await getServerSession(request);
    const userOrgId = session?.user?.orgId;

    if (userOrgId) {
      // 1. Primary: Supabase PostgREST for fast edge lookup
      const supabase = getSupabaseAdmin();
      let verifiedViaSupabase = false;

      if (supabase) {
        try {
          const { data: org, error: orgErr } = await supabase
            .from("organizations")
            .select("tier, vault_unlocked_until")
            .eq("id", userOrgId)
            .maybeSingle();

          if (!orgErr && org) {
            verifiedViaSupabase = true;
            if (
              org.tier === "pro" ||
              (org.vault_unlocked_until &&
                new Date(org.vault_unlocked_until) > new Date())
            ) {
              isVaultUnlocked = true;
            }
          }

          if (competitorId) {
            const { data: comp } = await supabase
              .from("competitors")
              .select("created_at")
              .eq("id", competitorId)
              .eq("org_id", userOrgId)
              .maybeSingle();

            if (comp?.created_at) {
              const parsed = new Date(comp.created_at);
              if (!isNaN(parsed.getTime())) {
                competitorCreatedAt = parsed;
              }
            }
          }
        } catch (sbErr) {
          console.warn("[VaultAPI] Supabase access check notice:", sbErr);
        }
      }

      // 2. Secondary: Drizzle live query with timeout fallback
      if (!verifiedViaSupabase && db) {
        try {
          const org = await withDbTimeout(
            db.query.organizations.findFirst({
              where: eq(schema.organizations.id, userOrgId),
            }),
            2000,
            null,
          );

          if (
            org?.tier === "pro" ||
            (org?.vaultUnlockedUntil &&
              new Date(org.vaultUnlockedUntil) > new Date())
          ) {
            isVaultUnlocked = true;
          }

          if (competitorId) {
            const comp = await withDbTimeout(
              db.query.competitors.findFirst({
                where: and(
                  eq(schema.competitors.id, competitorId),
                  eq(schema.competitors.orgId, userOrgId),
                ),
              }),
              2000,
              null,
            );
            if (comp?.createdAt) {
              const parsed = new Date(comp.createdAt);
              if (!isNaN(parsed.getTime())) {
                competitorCreatedAt = parsed;
              }
            }
          }
        } catch (err) {
          console.warn("[VaultAPI] DB check fallback:", err);
        }
      }
    }

    const timelineData = await getDomainTimeline(
      cleanDomain,
      competitorCreatedAt,
      isVaultUnlocked,
    );

    // Strictly enforce private, non-cached response to prevent cross-tenant data leaks
    return NextResponse.json(
      { success: true, data: timelineData },
      {
        headers: {
          "Cache-Control": "private, no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
        },
      },
    );
  } catch (error) {
    return internalErrorResponse(error, "Failed to fetch domain timeline");
  }
}
