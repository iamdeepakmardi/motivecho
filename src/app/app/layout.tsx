import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { AppSidebar } from "@/components/dashboard/AppSidebar";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const authUser = await getAuthenticatedUser();
  if (!authUser) {
    redirect("/login");
  }

  // Ensure user exists in Prisma
  let user = await prisma.user.findUnique({
    where: { id: authUser.id },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        id: authUser.id,
        email: authUser.email || "",
        name: authUser.user_metadata?.full_name || null,
        plan: "free",
      },
    });
  }

  return (
    <div className="flex min-h-screen bg-neutral-50/50">
      <AppSidebar userEmail={user.email} plan={user.plan} />
      <div className="flex-1 flex flex-col min-w-0">{children}</div>
    </div>
  );
}
