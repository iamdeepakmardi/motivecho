import { NextResponse } from "next/server";
import {
  getGlobalDomains,
  addGlobalDomain,
  updateGlobalDomainStatus,
  deleteGlobalDomain,
} from "@/lib/services/vault";

export async function GET() {
  try {
    const domains = await getGlobalDomains();
    const stats = {
      totalDomains: domains.length,
      activeDomains: domains.filter((d) => d.status === "active").length,
      pausedDomains: domains.filter((d) => d.status === "paused").length,
      totalChanges: domains.reduce((acc, d) => acc + (d.totalChangesCount || 0), 0),
      premiumUsersCount: 1, // Demo/Admin
      freeUsersCount: 3,
    };

    return NextResponse.json({
      success: true,
      data: {
        domains,
        stats,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/vault/domains error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch admin domains" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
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
  } catch (error) {
    console.error("POST /api/admin/vault/domains error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create domain" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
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
  } catch (error) {
    console.error("PATCH /api/admin/vault/domains error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update domain" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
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
  } catch (error) {
    console.error("DELETE /api/admin/vault/domains error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete domain" },
      { status: 500 },
    );
  }
}
