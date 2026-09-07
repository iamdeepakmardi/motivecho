import { NextResponse } from "next/server";
import {
  getGlobalDomains,
  addGlobalDomain,
  updateGlobalDomainStatus,
  deleteGlobalDomain,
} from "@/lib/services/vault";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { db, schema, withDbTimeout } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/server";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const domains = await getGlobalDomains();

    let premiumUsersCount = 0;
    let freeUsersCount = 0;
    const supabase = getSupabaseAdmin();
    if (supabase) {
      const { data: orgs } = await supabase.from("organizations").select("vault_unlocked_until");
      if (orgs) {
        const now = new Date();
        premiumUsersCount = orgs.filter(
          (o: any) => o.vault_unlocked_until && new Date(o.vault_unlocked_until) > now,
        ).length;
        freeUsersCount = Math.max(0, orgs.length - premiumUsersCount);
      }
    } else if (db) {
      try {
        const orgs = await withDbTimeout(
          db.query.organizations.findMany({ columns: { vaultUnlockedUntil: true } }),
          1500,
          [],
        );
        if (orgs) {
          const now = new Date();
          premiumUsersCount = orgs.filter(
            (o) => o.vaultUnlockedUntil && new Date(o.vaultUnlockedUntil) > now,
          ).length;
          freeUsersCount = Math.max(0, orgs.length - premiumUsersCount);
        }
      } catch {}
    }

    // Fetch page counts per domain from Supabase or Drizzle
    const pageCountsMap = new Map<string, { total: number; sitemap: number }>();
    if (supabase) {
      try {
        const { data: gPages } = await supabase
          .from("global_domain_pages")
          .select("domain, discovered_via");
        if (gPages) {
          for (const p of gPages) {
            const current = pageCountsMap.get(p.domain) || { total: 0, sitemap: 0 };
            current.total++;
            if (p.discovered_via === "sitemap") current.sitemap++;
            pageCountsMap.set(p.domain, current);
          }
        }
      } catch {}
    } else if (db) {
      try {
        const gPages = await withDbTimeout(
          db.query.globalDomainPages.findMany({
            columns: { domain: true, discoveredVia: true },
          }),
          1500,
          [],
        );
        if (gPages) {
          for (const p of gPages) {
            const current = pageCountsMap.get(p.domain) || { total: 0, sitemap: 0 };
            current.total++;
            if (p.discoveredVia === "sitemap") current.sitemap++;
            pageCountsMap.set(p.domain, current);
          }
        }
      } catch {}
    }

    const now = Date.now();
    const enrichedDomains = domains.map((d) => {
      const pageInfo = pageCountsMap.get(d.domain) || { total: 1, sitemap: 0 };
      const lastScanMs = d.lastScannedAt ? new Date(d.lastScannedAt).getTime() : 0;
      const diffHours = (now - lastScanMs) / (1000 * 60 * 60);
      const freshness: "fresh" | "moderate" | "stale" =
        !d.lastScannedAt || diffHours > 168
          ? "stale"
          : diffHours < 24
            ? "fresh"
            : "moderate";

      return {
        ...d,
        pagesCount: pageInfo.total,
        sitemapPagesCount: pageInfo.sitemap,
        freshness,
      };
    });

    const totalPagesDiscovered = enrichedDomains.reduce(
      (acc, d) => acc + (d.pagesCount || 1),
      0,
    );

    const freshCount = enrichedDomains.filter((d) => d.freshness === "fresh").length;
    const crawlHealthRate =
      domains.length > 0 ? Math.round((freshCount / domains.length) * 100) : 100;

    const stats = {
      totalDomains: domains.length,
      activeDomains: domains.filter((d) => d.status === "active").length,
      pausedDomains: domains.filter((d) => d.status === "paused").length,
      totalPagesDiscovered,
      crawlHealthRate,
      totalChanges: domains.reduce((acc, d) => acc + (d.totalChangesCount || 0), 0),
      premiumUsersCount,
      freeUsersCount,
    };

    return NextResponse.json({
      success: true,
      data: {
        domains: enrichedDomains,
        stats,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch admin domains";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    if (!body.domain || !body.name) {
      return NextResponse.json(
        { success: false, error: "domain and name are required" },
        { status: 400 },
      );
    }

    const domain = await addGlobalDomain({
      domain: body.domain,
      name: body.name,
      industry: body.industry || "Technology",
      logoUrl: body.logoUrl,
      isAdminTracked: true,
      status: body.status || "active",
    });

    return NextResponse.json({
      success: true,
      data: domain,
      message: `Added ${domain.domain} to 24/7 Global Radar Vault`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to create domain";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function PATCH(request: Request) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    if (!body.domain || !body.status) {
      return NextResponse.json(
        { success: false, error: "domain and status required" },
        { status: 400 },
      );
    }

    const updated = await updateGlobalDomainStatus(body.domain, body.status);
    return NextResponse.json({
      success: updated,
      message: `Updated status for ${body.domain} to ${body.status}`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update domain";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function DELETE(request: Request) {
  try {
    await requireAdmin(request);
    const { searchParams } = new URL(request.url);
    const domain = searchParams.get("domain");

    if (!domain) {
      return NextResponse.json(
        { success: false, error: "domain parameter required" },
        { status: 400 },
      );
    }

    await deleteGlobalDomain(domain);
    return NextResponse.json({
      success: true,
      message: `Removed ${domain} from Global Radar Vault`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete domain";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
