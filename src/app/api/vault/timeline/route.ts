import { NextResponse } from "next/server";
import { getDomainTimeline, getGlobalDomains } from "@/lib/services/vault";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { getServerSession } from "@/lib/auth/server";
import { MemoryCache } from "@/lib/cache/memory-cache";
import { getOrSetEdgeCache } from "@/lib/cache/edge-cache";

/**
 * GET /api/vault/timeline?domain=stripe.com&competitorId=...
 *
 * Returns historical timeline for a domain from the Global Radar Vault.
 * Applies paywall gating:
 * - Free users: see recent changes / changes after competitor creation date. Older changes are locked.
 * - Vault Pro users (vaultUnlockedUntil > now): see full 1-year history.
 */
export async function GET(request: Request) {
  return getOrSetEdgeCache(request, async () => {
    try {
      const { searchParams } = new URL(request.url);
      const domain = searchParams.get("domain");

      if (!domain) {
        // If no specific domain, return list of all tracked vault domains from cache
        const allDomains = await MemoryCache.getOrSet(
          "vault_global_domains",
          () => getGlobalDomains(),
          60, // 60s TTL
          ["vault_domains"],
        );
        return NextResponse.json({
          success: true,
          data: allDomains,
        });
      }

    const cleanDomain = domain
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "")
      .toLowerCase();
    const competitorId = searchParams.get("competitorId");

    let isVaultUnlocked = false;
    let competitorCreatedAt: Date | null = null;

    // Check organization tier / vault access from session
    const session = await getServerSession(request);
    const userOrgId =
      session?.user?.orgId || process.env.DEFAULT_ORG_ID || "default-org";

    if (db) {
      try {
        const org = await withDbTimeout(
          db.query.organizations.findFirst({
            where: eq(schema.organizations.id, userOrgId),
          }),
          2000,
          null,
        );

        if (
          org?.vaultUnlockedUntil &&
          new Date(org.vaultUnlockedUntil) > new Date()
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

    const timelineData = await getDomainTimeline(
      cleanDomain,
      competitorCreatedAt,
      isVaultUnlocked,
    );

    return NextResponse.json({
      success: true,
      data: timelineData,
    });
    } catch (error) {
      console.error("GET /api/vault/timeline error:", error);
      return NextResponse.json(
        { success: false, error: "Failed to fetch domain timeline" },
        { status: 500 },
      );
    }
  }, 60);
}
