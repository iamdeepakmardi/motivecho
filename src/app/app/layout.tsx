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
  const [isImpersonated, setIsImpersonated] = useState(false);
  const [impersonatedEmail, setImpersonatedEmail] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) {
          router.push("/login");
          return;
        }

        const data = await res.json();
        const user = data.data?.user;
        const org = data.data?.organization;

        if (!isMounted) return;

        if (user?.name?.includes("[Impersonated]")) {
          setIsImpersonated(true);
          setImpersonatedEmail(user?.email || "");
        }

        const isSuperadminOrg = user?.orgId === "platform-superadmin-org";
        const hasCompleted = Boolean(
          org?.onboardingCompleted || isSuperadminOrg,
        );

        setAuthState({
          isLoggedIn: true,
          hasCompletedOnboarding: hasCompleted,
          userName: user?.name,
          userEmail: user?.email,
        });

        if (!hasCompleted && window.location.pathname !== "/onboarding") {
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
    <div className="flex h-screen overflow-hidden bg-neutral-50/50 dark:bg-neutral-950">
      <aside className="hidden md:block w-64 shrink-0 h-full">
        <AppSidebar />
      </aside>
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {isImpersonated && (
          <div className="bg-amber-500/15 border-b border-amber-500/30 text-amber-300 px-4 py-1.5 text-xs flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
              <span>
                <strong>Support Impersonation Active:</strong> Viewing tenant as{" "}
                <code className="bg-black/40 px-1 py-0.5 rounded font-mono">
                  {impersonatedEmail}
                </code>
              </span>
            </div>
            <button
              onClick={() => {
                window.location.href = "/admin/vault";
              }}
              className="underline hover:text-white font-medium cursor-pointer"
            >
              Exit Impersonation &amp; Return to Admin
            </button>
          </div>
        )}
        <Topbar />
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
