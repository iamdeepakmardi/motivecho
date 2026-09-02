"use client";

import { useEffect, useSyncExternalStore } from "react";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { Topbar } from "@/components/layout/Topbar";
import { useAppStore } from "@/lib/mock-data/store";
import { useRouter, usePathname } from "next/navigation";

const emptySubscribe = () => () => {};

export default function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isLoggedIn, hasCompletedOnboarding, syncFromBackend } = useAppStore();
  const router = useRouter();
  const pathname = usePathname();
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (isMounted) {
      if (!isLoggedIn) {
        router.push("/login");
      } else if (!hasCompletedOnboarding && pathname !== "/onboarding") {
        router.push("/onboarding");
      } else {
        syncFromBackend();
      }
    }
  }, [isMounted, isLoggedIn, hasCompletedOnboarding, router, pathname, syncFromBackend]);

  if (!isMounted || !isLoggedIn) {
    return null;
  }

  return (
    <div className="flex min-h-screen bg-muted/40">
      <div className="hidden md:block w-64 shrink-0">
        <AppSidebar />
      </div>
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
