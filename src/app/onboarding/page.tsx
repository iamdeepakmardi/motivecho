import { redirect } from "next/navigation";
import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { OnboardingWizard } from "./OnboardingWizard";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const authUser = await getAuthenticatedUser();
  if (!authUser) {
    redirect("/login?redirectTo=/onboarding");
  }

  const user = await getUserProfile(authUser.id);
  const plan = user?.plan || "free";
  const maxAllowed = plan === "pro" ? 25 : 2;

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

  return (
    <OnboardingWizard
      userEmail={user.email}
      userName={user.name}
      plan={plan}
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
