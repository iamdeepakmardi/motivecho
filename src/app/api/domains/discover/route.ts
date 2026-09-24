import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { discoverSitemapAndPages } from "@/lib/services/sitemap";

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { url, urls } = body;

    // Handle batch discovery for multiple domains (e.g. onboarding)
    if (Array.isArray(urls) && urls.length > 0) {
      const validUrls = urls.filter(
        (u) => typeof u === "string" && u.trim().length > 0,
      );
      if (validUrls.length === 0) {
        return NextResponse.json(
          {
            error:
              "Please provide at least one valid website URL or company domain",
          },
          { status: 400 },
        );
      }

      const discoveries = await Promise.all(
        validUrls.map((u) => discoverSitemapAndPages(u.trim())),
      );

      return NextResponse.json({
        success: true,
        discoveries,
      });
    }

    if (!url || typeof url !== "string" || !url.trim()) {
      return NextResponse.json(
        { error: "Please provide a valid website URL or company domain" },
        { status: 400 },
      );
    }

    const discovery = await discoverSitemapAndPages(url.trim());
    return NextResponse.json({
      success: true,
      ...discovery,
    });
  } catch (error: any) {
    console.error("[API domains/discover] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to discover competitor pages" },
      { status: 400 },
    );
  }
}
