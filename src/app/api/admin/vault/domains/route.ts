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

    const stats = {
      totalDomains: domains.length,
      activeDomains: domains.filter((d) => d.status === "active").length,
      pausedDomains: domains.filter((d) => d.status === "paused").length,
      totalChanges: domains.reduce((acc, d) => acc + (d.totalChangesCount || 0), 0),
      premiumUsersCount,
      freeUsersCount,
    };

    return NextResponse.json({
      success: true,
      data: {
        domains,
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
