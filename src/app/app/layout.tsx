"use client";

import { useEffect, useState } from "react";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { Topbar } from "@/components/layout/Topbar";
import { useAppStore } from "@/lib/mock-data/store";
import { useRouter, usePathname } from "next/navigation";

export default function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isLoggedIn, hasCompletedOnboarding } = useAppStore();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted) {
      if (!isLoggedIn) {
        router.push("/login");
      } else if (!hasCompletedOnboarding && pathname !== "/onboarding") {
        router.push("/onboarding");
      }
    }
  }, [mounted, isLoggedIn, hasCompletedOnboarding, router, pathname]);

  if (!mounted || !isLoggedIn) {
    return null; // or a loading spinner
  }

  return (
    <div className="flex min-h-screen bg-muted/40">
      <div className="hidden md:block w-64 shrink-0">
        <AppSidebar />
      </div>
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
