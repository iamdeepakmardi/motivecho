import { NextResponse } from "next/server";
import {
  getGlobalDomains,
  addGlobalDomain,
  updateGlobalDomainStatus,
  deleteGlobalDomain,
} from "@/lib/services/vault";
import { requireAdmin } from "@/lib/auth/server";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const domains = await getGlobalDomains();
    const stats = {
      totalDomains: domains.length,
      activeDomains: domains.filter((d) => d.status === "active").length,
      pausedDomains: domains.filter((d) => d.status === "paused").length,
      totalChanges: domains.reduce((acc, d) => acc + (d.totalChangesCount || 0), 0),
      premiumUsersCount: 1,
      freeUsersCount: 3,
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
