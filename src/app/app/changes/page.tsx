import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { ChangesClient } from "./ChangesClient";

export const dynamic = "force-dynamic";

export default async function ChangesPage() {
  const authUser = await getAuthenticatedUser();
  if (!authUser) return null;

  // Query tracked domains for this user
  const trackedRecords = await prisma.trackedDomain.findMany({
    where: {
      userId: authUser.id,
      removedAt: null,
    },
    select: { domainId: true },
  });

  const domainIds = trackedRecords.map((t) => t.domainId);

  const changes = await prisma.change.findMany({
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
    take: 50,
  });

  return <ChangesClient changes={changes} />;
}
