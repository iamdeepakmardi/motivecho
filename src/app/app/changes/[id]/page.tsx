import { notFound } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { ChangeDetailClient } from "./ChangeDetailClient";
import { UntrackedChangePrompt } from "@/components/dashboard/UntrackedChangePrompt";

export const dynamic = "force-dynamic";

export default async function ChangeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const authUser = await getAuthenticatedUser();
  if (!authUser) return null;

  const { id: changeId } = await params;

  const change = await prisma.change.findUnique({
    where: { id: changeId },
    include: {
      domain: {
        select: {
          id: true,
          name: true,
          canonicalDomain: true,
        },
      },
      page: {
        select: {
          url: true,
          pageType: true,
        },
      },
      previousSnapshot: {
        select: {
          screenshotUrl: true,
          createdAt: true,
        },
      },
      currentSnapshot: {
        select: {
          screenshotUrl: true,
          createdAt: true,
        },
      },
      userAnalyses: {
        where: { userId: authUser.id },
      },
    },
  });

  if (!change) {
    notFound();
  }

  // Verify requesting user actively tracks this competitor domain
  const tracking = await prisma.trackedDomain.findUnique({
    where: {
      userId_domainId: {
        userId: authUser.id,
        domainId: change.domainId,
      },
    },
  });

  if (!tracking || tracking.removedAt) {
    const sanitizedChange = {
      id: change.id,
      category: change.category,
      impact: change.impact,
      detectedAt: change.detectedAt,
      domain: change.domain,
      page: {
        pageType: change.page.pageType,
        url: `https://${change.domain.canonicalDomain}/[masked-${change.page.pageType.toLowerCase()}]`,
      },
      title: `Commercial Surface Modification Detected on ${change.page.pageType}`,
    };
    return <UntrackedChangePrompt change={sanitizedChange} />;
  }

  const formattedChange = {
    ...change,
    userAnalysis: change.userAnalyses[0] || null,
  };

  return <ChangeDetailClient change={formattedChange} />;
}
