import { NextResponse } from "next/server";
import { getGlobalDomainDetails, deleteGlobalDomain } from "@/lib/services/vault";
import { requireAdmin } from "@/lib/auth/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ domain: string }> },
) {
  try {
    await requireAdmin(request);
    const { domain } = await params;
    const cleanDomain = decodeURIComponent(domain).toLowerCase().trim();

    const data = await getGlobalDomainDetails(cleanDomain);
    if (!data.domainInfo) {
      return NextResponse.json(
        { success: false, error: `Domain ${cleanDomain} not found in Radar Vault` },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch domain details";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ domain: string }> },
) {
  try {
    await requireAdmin(request);
    const { domain } = await params;
    const cleanDomain = decodeURIComponent(domain).toLowerCase().trim();

    await deleteGlobalDomain(cleanDomain);
    return NextResponse.json({
      success: true,
      message: `Domain ${cleanDomain} deleted from Radar Vault`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete domain";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
