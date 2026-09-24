import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import { AppSidebar } from "@/components/dashboard/AppSidebar";
import { SubscriptionGuard } from "@/components/dashboard/SubscriptionGuard";
import { SubscriptionPaywall } from "@/components/dashboard/SubscriptionPaywall";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const authUser = await getAuthenticatedUser();
  if (!authUser) {
    redirect("/login");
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

  const headerList = await headers();
  const pathname = headerList.get("x-pathname") || "";
  const isSubscribed = user?.subscriptionStatus === "active";
  const isSettingsRoute = pathname.startsWith("/app/settings");

  return (
    <div className="flex min-h-screen bg-neutral-50/50">
      <AppSidebar
        userEmail={user?.email || authUser.email || ""}
        plan={user?.plan || "free"}
        subscriptionStatus={user?.subscriptionStatus || "none"}
      />
      <div className="flex-1 flex flex-col min-w-0">
        {!isSubscribed && !isSettingsRoute ? (
          <SubscriptionPaywall
            userEmail={user?.email || authUser.email || ""}
            status={user?.subscriptionStatus || "none"}
          />
        ) : (
          <SubscriptionGuard
            isSubscribed={isSubscribed}
            subscriptionStatus={user?.subscriptionStatus || "none"}
            userEmail={user?.email || authUser.email || ""}
          >
            {children}
          </SubscriptionGuard>
        )}
      </div>
    </div>
  );
}
