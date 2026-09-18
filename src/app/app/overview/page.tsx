import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { OverviewClient } from "./OverviewClient";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const authUser = await getAuthenticatedUser();
  if (!authUser) return null;

  const user = await prisma.user.findUnique({
    where: { id: authUser.id },
    select: { plan: true },
  });

  const userPlan = user?.plan || "free";
  const maxAllowed = userPlan === "pro" ? 25 : 2;

  // Active tracked domains
  const trackedRecords = await prisma.trackedDomain.findMany({
    where: {
      userId: authUser.id,
      removedAt: null,
    },
    include: {
      domain: {
        include: {
          pages: {
            select: { pageType: true },
          },
        },
      },
    },
    orderBy: { addedAt: "desc" },
  });

  const domainIds = trackedRecords.map((t) => t.domainId);

  // Recent changes across tracked domains
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000);
  const recentChanges = await prisma.change.findMany({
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
  });

  // Metric counts
  const recentChangesCount = await prisma.change.count({
    where: {
      domainId: { in: domainIds },
      detectedAt: { gte: sevenDaysAgo },
    },
  });

  const highThreatCount = await prisma.userAnalysis.count({
    where: {
      userId: authUser.id,
      threatScore: { gte: 75 },
    },
  });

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
