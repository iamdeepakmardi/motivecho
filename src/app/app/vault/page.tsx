import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { VaultClient } from "./VaultClient";

export const dynamic = "force-dynamic";

export default async function VaultPage() {
  const authUser = await getAuthenticatedUser();
  if (!authUser) return null;

  const domains = await prisma.domain.findMany({
    include: {
      _count: {
        select: {
          pages: true,
          changes: true,
        },
      },
    },
    orderBy: { firstSeenAt: "desc" },
    take: 100,
  });

  return <VaultClient domains={domains} />;
}
