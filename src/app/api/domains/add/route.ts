import { NextResponse } from "next/server";
import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import {
  enrollDomainForUser,
  enrollMultipleDomainsForUser,
} from "@/lib/services/domain";
import { validateCandidateUrl } from "@/lib/utils/canonicalize";

function validateSitemapInput(sitemapUrl?: string): string | undefined {
  if (!sitemapUrl || typeof sitemapUrl !== "string" || !sitemapUrl.trim())
    return undefined;
  const validation = validateCandidateUrl(sitemapUrl);
  if (!validation.isValid) {
    throw new Error(`Invalid sitemap URL: ${validation.error}`);
  }
  return sitemapUrl.trim();
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profile = await getUserProfile(user.id, user.email);
  if (profile?.subscriptionStatus !== "active") {
    return NextResponse.json(
      {
        error:
          "Active subscription required. Please subscribe to Pro to track competitors.",
        code: "SUBSCRIPTION_REQUIRED",
      },
      { status: 403 },
    );
  }

  try {
    const body = await request.json();
    const {
      domain,
      domains,
      pageTypes,
      pages,
      selectedPages,
      allDiscoveredPages,
      sitemapUrl,
    } = body;

    // Handle batch enrollment (e.g. from onboarding wizard)
    if (Array.isArray(domains) && domains.length > 0) {
      const items = domains.map((d: any) => ({
        rawDomain: d.domain || d.rawDomain,
        pageTypes:
          Array.isArray(d.pageTypes) && d.pageTypes.length > 0
            ? d.pageTypes
            : undefined,
        pages:
          Array.isArray(d.pages) && d.pages.length > 0 ? d.pages : undefined,
        selectedPages:
          Array.isArray(d.selectedPages) && d.selectedPages.length > 0
            ? d.selectedPages
            : undefined,
        allDiscoveredPages:
          Array.isArray(d.allDiscoveredPages) && d.allDiscoveredPages.length > 0
            ? d.allDiscoveredPages
            : undefined,
        sitemapUrl: validateSitemapInput(d.sitemapUrl),
      }));

      const batchResult = await enrollMultipleDomainsForUser({
        userId: user.id,
        items,
      });

      return NextResponse.json(batchResult);
    }

    if (!domain) {
      return NextResponse.json(
        { error: "Domain or URL is required" },
        { status: 400 },
      );
    }

    const result = await enrollDomainForUser({
      userId: user.id,
      rawDomain: domain,
      pageTypes:
        Array.isArray(pageTypes) && pageTypes.length > 0
          ? pageTypes
          : undefined,
      pages: Array.isArray(pages) && pages.length > 0 ? pages : undefined,
      selectedPages:
        Array.isArray(selectedPages) && selectedPages.length > 0
          ? selectedPages
          : undefined,
      allDiscoveredPages:
        Array.isArray(allDiscoveredPages) && allDiscoveredPages.length > 0
          ? allDiscoveredPages
          : undefined,
      sitemapUrl: validateSitemapInput(sitemapUrl),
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
