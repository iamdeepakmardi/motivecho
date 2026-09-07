import { NextResponse } from "next/server";
import {
  getGlobalDomainPages,
  addGlobalDomainPage,
  deleteGlobalDomainPage,
} from "@/lib/services/vault";
import { requireAdmin } from "@/lib/auth/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ domain: string }> },
) {
  try {
    await requireAdmin(request);
    const { domain } = await params;
    const cleanDomain = decodeURIComponent(domain).toLowerCase().trim();

    const pages = await getGlobalDomainPages(cleanDomain);
    return NextResponse.json({ success: true, data: pages });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch domain pages";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ domain: string }> },
) {
  try {
    await requireAdmin(request);
    const { domain } = await params;
    const cleanDomain = decodeURIComponent(domain).toLowerCase().trim();

    const body = await request.json();
    if (!body.path) {
      return NextResponse.json(
        { success: false, error: "path is required (e.g. /pricing)" },
        { status: 400 },
      );
    }

    const newPage = await addGlobalDomainPage(cleanDomain, {
      path: body.path,
      url: body.url,
      pageType: body.pageType || "other",
      discoveredVia: "manual",
    });

    return NextResponse.json({
      success: true,
      data: newPage,
      message: `Added route ${newPage.path} to ${cleanDomain}`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to add domain page";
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

    const { searchParams } = new URL(request.url);
    const pageId = searchParams.get("pageId");

    if (!pageId) {
      return NextResponse.json(
        { success: false, error: "pageId query parameter required" },
        { status: 400 },
      );
    }

    await deleteGlobalDomainPage(cleanDomain, pageId);
    return NextResponse.json({
      success: true,
      message: `Removed route ${pageId} from ${cleanDomain}`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete page";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
