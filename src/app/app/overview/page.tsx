import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { OverviewClient } from "./OverviewClient";
import {
  MAX_COMPETITORS_FREE,
  MAX_COMPETITORS_PRO,
} from "@/lib/constants/quotas";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const authUser = await getAuthenticatedUser();
  if (!authUser) return null;

  const fullName =
    authUser.user_metadata?.full_name ||
    authUser.user_metadata?.name ||
    undefined;

  const user = await getUserProfile(
    authUser.id,
    authUser.email || undefined,
    fullName,
  );
  const subscriptionStatus = user?.subscriptionStatus || "none";
  const isPro = subscriptionStatus === "active";
  const userPlan = isPro ? "pro" : "free";
  const maxAllowed = isPro ? MAX_COMPETITORS_PRO : MAX_COMPETITORS_FREE;

  // Run initial independent queries concurrently
  const [trackedRecords, highThreatCount, userTrackedPages] = await Promise.all(
    [
      prisma.trackedDomain.findMany({
        where: {
          userId: authUser.id,
          removedAt: null,
        },
        include: {
          domain: {
            include: {
              pages: {
                where: { isDiscovered: false },
                select: { pageType: true },
              },
            },
          },
          trackedPages: {
            include: {
              page: {
                select: { pageType: true },
              },
            },
          },
        },
        orderBy: { addedAt: "desc" },
      }),
      prisma.userAnalysis.count({
        where: {
          userId: authUser.id,
          threatScore: { gte: 75 },
        },
      }),
      prisma.trackedPage.findMany({
        where: { userId: authUser.id },
        select: { pageId: true },
      }),
    ],
  );

  const domainIds = trackedRecords.map((t) => t.domainId);
  const trackedPageIds = userTrackedPages.map((tp) => tp.pageId);

  // If no domains tracked, short-circuit change queries
  let recentChanges: any[] = [];
  let recentChangesCount = 0;

  if (domainIds.length > 0) {
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000);
    const changeWhere: any = {
      domainId: { in: domainIds },
    };
    if (trackedPageIds.length > 0) {
      changeWhere.pageId = { in: trackedPageIds };
    }

    [recentChanges, recentChangesCount] = await Promise.all([
      prisma.change.findMany({
        where: changeWhere,
        include: {
          domain: {
            select: {
              id: true,
              name: true,
              canonicalDomain: true,
            },
          },
          userAnalyses: {
            where: { userId: authUser.id },
            select: {
              threatScore: true,
              motiveDecoded: true,
              salesCounterScript: true,
            },
          },
        },
        orderBy: { detectedAt: "desc" },
        take: 10,
      }),
      prisma.change.count({
        where: {
          ...changeWhere,
          detectedAt: { gte: sevenDaysAgo },
        },
      }),
    ]);
  }

  const isolatedTrackedDomains = trackedRecords.map((t) => ({
    ...t,
    domain: {
      ...t.domain,
      pages:
        t.trackedPages && t.trackedPages.length > 0
          ? t.trackedPages.map((tp) => tp.page)
          : t.domain.pages,
    },
  }));

  return (
    <OverviewClient
      userPlan={userPlan}
      trackedCount={trackedRecords.length}
      maxAllowed={maxAllowed}
      recentChangesCount={recentChangesCount}
      highThreatCount={highThreatCount}
      recentChanges={recentChanges}
      trackedDomains={isolatedTrackedDomains}
    />
  );
}
