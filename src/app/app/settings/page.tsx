import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { SettingsClient } from "./SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const authUser = await getAuthenticatedUser();
  if (!authUser) return null;

  const user = await prisma.user.findUnique({
    where: { id: authUser.id },
  });

  if (!user) return null;

  // Extract authentication providers
  const providers: string[] =
    (authUser.app_metadata?.providers as string[]) ||
    (authUser.app_metadata?.provider
      ? [authUser.app_metadata.provider as string]
      : []);

  // Cross-reference with identities array if available
  if (authUser.identities && Array.isArray(authUser.identities)) {
    authUser.identities.forEach((idObj) => {
      if (idObj.provider && !providers.includes(idObj.provider)) {
        providers.push(idObj.provider);
      }
    });
  }

  const hasPassword = providers.includes("email");
  const isGoogleUser = providers.includes("google");

  return (
    <SettingsClient
      user={user}
      authInfo={{
        providers,
        hasPassword,
        isGoogleUser,
      }}
    />
  );
}
