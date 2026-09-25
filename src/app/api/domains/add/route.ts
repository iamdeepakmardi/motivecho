import { NextResponse } from "next/server";
import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import {
  enrollDomainForUser,
  enrollMultipleDomainsForUser,
} from "@/lib/services/domain";
import { validateSitemapUrl } from "@/lib/utils/canonicalize";

import { prisma } from "@/lib/prisma";
import {
  MAX_COMPETITORS_FREE,
  MAX_COMPETITORS_PRO,
} from "@/lib/constants/quotas";

function validateSitemapInput(sitemapUrl?: string): string | undefined {
  if (!sitemapUrl || typeof sitemapUrl !== "string" || !sitemapUrl.trim())
    return undefined;
  const validation = validateSitemapUrl(sitemapUrl);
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
  const isPro = profile?.subscriptionStatus === "active";
  const maxCompetitors = isPro ? MAX_COMPETITORS_PRO : MAX_COMPETITORS_FREE;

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

    // Check active competitor count for quotas
    const activeTrackedCount = await prisma.trackedDomain.count({
      where: { userId: user.id, removedAt: null },
    });

    // Handle batch enrollment (e.g. from onboarding wizard)
    if (Array.isArray(domains) && domains.length > 0) {
      if (activeTrackedCount + domains.length > maxCompetitors) {
        return NextResponse.json(
          {
            error: isPro
              ? `Competitor limit exceeded. You can track up to ${maxCompetitors} competitors.`
              : `Free plan limit reached (${activeTrackedCount}/${maxCompetitors} competitors). Upgrade to Pro to track up to 20 competitors.`,
            code: isPro ? "QUOTA_EXCEEDED" : "UPGRADE_REQUIRED",
          },
          { status: 403 },
        );
      }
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

    if (activeTrackedCount >= maxCompetitors) {
      // Check if domain is already being actively tracked by user (in which case it's an update, not a new competitor)
      const cleanInput = domain
        .toLowerCase()
        .trim()
        .replace(/^(https?:\/\/)?(www\.)?/, "")
        .split("/")[0]
        .split("?")[0]
        .split("#")[0];

      const existingTracked = await prisma.trackedDomain.findFirst({
        where: {
          userId: user.id,
          removedAt: null,
          domain: {
            canonicalDomain: cleanInput,
          },
        },
      });

      if (!existingTracked) {
        return NextResponse.json(
          {
            error: isPro
              ? `Competitor limit reached (${activeTrackedCount}/${maxCompetitors} competitors).`
              : `Free plan limit reached (${activeTrackedCount}/${maxCompetitors} competitors). Upgrade to Pro to track up to 20 competitors.`,
            code: isPro ? "QUOTA_EXCEEDED" : "UPGRADE_REQUIRED",
          },
          { status: 403 },
        );
      }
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
