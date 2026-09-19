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

  const user = await getUserProfile(authUser.id);

  return (
    <div className="flex min-h-screen bg-neutral-50/50">
      <AppSidebar userEmail={user.email} plan={user.plan} />
      <div className="flex-1 flex flex-col min-w-0">{children}</div>
    </div>
  );
}
