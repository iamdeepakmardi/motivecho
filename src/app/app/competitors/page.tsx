import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { CompetitorsClient } from "./CompetitorsClient";

export const dynamic = "force-dynamic";

export default async function CompetitorsPage() {
  const authUser = await getAuthenticatedUser();
  if (!authUser) return null;

  const tracked = await prisma.trackedDomain.findMany({
    where: {
      userId: authUser.id,
      removedAt: null,
    },
    include: {
      domain: {
        include: {
          pages: {
            where: { isDiscovered: false },
            select: {
              id: true,
              url: true,
              pageType: true,
              crawlFrequency: true,
              lastCrawlStatus: true,
              lastCrawledAt: true,
            },
          },
          _count: {
            select: {
              changes: true,
            },
          },
        },
      },
      trackedPages: {
        include: {
          page: {
            select: {
              id: true,
              url: true,
              pageType: true,
              crawlFrequency: true,
              lastCrawlStatus: true,
              lastCrawledAt: true,
            },
          },
        },
      },
    },
    orderBy: { addedAt: "desc" },
  });

  const isolatedTracked = tracked.map((t) => ({
    ...t,
    domain: {
      ...t.domain,
      pages:
        t.trackedPages && t.trackedPages.length > 0
          ? t.trackedPages.map((tp) => tp.page)
          : t.domain.pages,
    },
  }));

  return <CompetitorsClient trackedDomains={isolatedTracked} />;
}
