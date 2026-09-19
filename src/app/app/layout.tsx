import { redirect } from "next/navigation";
import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import { AppSidebar } from "@/components/dashboard/AppSidebar";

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
    fullName
  );

  return (
    <div className="flex min-h-screen bg-neutral-50/50">
      <AppSidebar
        userEmail={user?.email || authUser.email || ""}
        plan={user?.plan || "free"}
      />
      <div className="flex-1 flex flex-col min-w-0">{children}</div>
    </div>
  );
}
