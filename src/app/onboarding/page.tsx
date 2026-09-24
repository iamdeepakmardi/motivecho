import { redirect } from "next/navigation";
import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { OnboardingWizard } from "./OnboardingWizard";

import { MAX_COMPETITORS_PER_ACCOUNT } from "@/lib/constants/quotas";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const authUser = await getAuthenticatedUser();
  if (!authUser) {
    redirect("/login?redirectTo=/onboarding");
  }

  const fullName =
    authUser.user_metadata?.full_name ||
    authUser.user_metadata?.name ||
    undefined;

  const user = await getUserProfile(
    authUser.id,
    authUser.email || undefined,
    fullName,
  );
  const plan = user?.plan || "free";
  const maxAllowed = MAX_COMPETITORS_PER_ACCOUNT;

  // Check how many competitors the user is currently tracking
  const trackedRecords = await prisma.trackedDomain.findMany({
    where: {
      userId: authUser.id,
      removedAt: null,
    },
    include: {
      domain: {
        select: {
          id: true,
          name: true,
          canonicalDomain: true,
        },
      },
    },
  });

  const activeCount = trackedRecords.length;
  const remainingSlots = Math.max(0, maxAllowed - activeCount);
  const subscriptionStatus = user?.subscriptionStatus || "none";

  return (
    <OnboardingWizard
      userEmail={user?.email || authUser.email || ""}
      userName={user?.name || fullName || null}
      plan={plan}
      subscriptionStatus={subscriptionStatus}
      activeCount={activeCount}
      maxAllowed={maxAllowed}
      remainingSlots={remainingSlots}
      existingTrackedDomains={trackedRecords.map((t) => ({
        id: t.domain.id,
        name: t.domain.name,
        canonicalDomain: t.domain.canonicalDomain,
      }))}
    />
  );
}
