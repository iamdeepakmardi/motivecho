"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { Topbar } from "@/components/layout/Topbar";
import { useAppStore } from "@/lib/mock-data/store";

export default function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { syncFromBackend, setAuthState } = useAppStore();
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) {
          router.push("/login");
          return;
        }

        const data = await res.json();
        const user = data.data?.user;
        const org = data.data?.organization;

        if (!isMounted) return;

        setAuthState({
          isLoggedIn: true,
          hasCompletedOnboarding: org?.onboardingCompleted ?? false,
          userName: user?.name,
          userEmail: user?.email,
        });

        if (!org?.onboardingCompleted && window.location.pathname !== "/onboarding") {
          router.push("/onboarding");
          return;
        }

        // Set auth checked immediately so workspace renders with 0ms delay
        setAuthChecked(true);

        // Sync backend data non-blockingly in background
        void syncFromBackend();
      } catch {
        if (isMounted) {
          router.push("/login");
        }
      }
    }

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, [router, syncFromBackend, setAuthState]);

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-pulse text-muted-foreground text-sm">
          Loading workspace...
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-muted/40">
      <aside className="hidden md:block w-64 shrink-0 h-full">
        <AppSidebar />
      </aside>
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
