import { NextResponse } from "next/server";
import {
  getGlobalDomainDetails,
  deleteGlobalDomain,
} from "@/lib/services/vault";
import { requireAdmin } from "@/lib/auth/server";
import { adminErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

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
        {
          success: false,
          error: `Domain ${cleanDomain} not found in Radar Vault`,
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error: unknown) {
    return adminErrorResponse(error, "Failed to fetch domain details");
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
    return adminErrorResponse(error, "Failed to delete domain");
  }
}
