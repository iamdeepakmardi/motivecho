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
    const { url } = body;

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
