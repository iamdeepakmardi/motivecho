import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { enrollDomainForUser } from "@/lib/services/domain";

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { domain, pageTypes, pages, selectedPages, allDiscoveredPages, sitemapUrl } = body;

    if (!domain) {
      return NextResponse.json({ error: "Domain or URL is required" }, { status: 400 });
    }

    const result = await enrollDomainForUser({
      userId: user.id,
      rawDomain: domain,
      pageTypes: Array.isArray(pageTypes) && pageTypes.length > 0 ? pageTypes : undefined,
      pages: Array.isArray(pages) && pages.length > 0 ? pages : undefined,
      selectedPages: Array.isArray(selectedPages) && selectedPages.length > 0 ? selectedPages : undefined,
      allDiscoveredPages: Array.isArray(allDiscoveredPages) && allDiscoveredPages.length > 0 ? allDiscoveredPages : undefined,
      sitemapUrl: typeof sitemapUrl === "string" ? sitemapUrl : undefined,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("[API domains/add] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to add domain" },
      { status: 400 },
    );
  }
}
