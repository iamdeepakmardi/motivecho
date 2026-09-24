import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { OverviewClient } from "./OverviewClient";
import { MAX_COMPETITORS_PER_ACCOUNT } from "@/lib/constants/quotas";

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
  const userPlan = user?.plan || "free";
  const maxAllowed = MAX_COMPETITORS_PER_ACCOUNT;

  // Run initial independent queries concurrently
  const [trackedRecords, highThreatCount] = await Promise.all([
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
      },
      orderBy: { addedAt: "desc" },
    }),
    prisma.userAnalysis.count({
      where: {
        userId: authUser.id,
        threatScore: { gte: 75 },
      },
    }),
  ]);

  const domainIds = trackedRecords.map((t) => t.domainId);

  // If no domains tracked, short-circuit change queries
  let recentChanges: any[] = [];
  let recentChangesCount = 0;

  if (domainIds.length > 0) {
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000);
    [recentChanges, recentChangesCount] = await Promise.all([
      prisma.change.findMany({
        where: {
          domainId: { in: domainIds },
        },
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
          domainId: { in: domainIds },
          detectedAt: { gte: sevenDaysAgo },
        },
      }),
    ]);
  }

  return (
    <OverviewClient
      userPlan={userPlan}
      trackedCount={trackedRecords.length}
      maxAllowed={maxAllowed}
      recentChangesCount={recentChangesCount}
      highThreatCount={highThreatCount}
      recentChanges={recentChanges}
      trackedDomains={trackedRecords}
    />
  );
}
