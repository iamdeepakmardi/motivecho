import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import { AppSidebar } from "@/components/dashboard/AppSidebar";
import { SubscriptionGuard } from "@/components/dashboard/SubscriptionGuard";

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

  const isSubscribed = user?.subscriptionStatus === "active";

  return (
    <div className="flex min-h-screen bg-neutral-50/50">
      <AppSidebar
        userEmail={user?.email || authUser.email || ""}
        plan={user?.plan || "free"}
        subscriptionStatus={user?.subscriptionStatus || "none"}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <SubscriptionGuard
          isSubscribed={isSubscribed}
          subscriptionStatus={user?.subscriptionStatus || "none"}
          userEmail={user?.email || authUser.email || ""}
        >
          {children}
        </SubscriptionGuard>
      </div>
    </div>
  );
}
