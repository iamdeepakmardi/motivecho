"use client";

import { useEffect, useState } from "react";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { Topbar } from "@/components/layout/Topbar";
import { useAppStore } from "@/lib/mock-data/store";
import { Loader2 } from "lucide-react";

export default function AdminShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { login } = useAppStore();
  const [isVerifying, setIsVerifying] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    async function verifyAdminSession() {
      try {
        const res = await fetch("/api/auth/profile");
        const json = await res.json().catch(() => ({}));

        if (!isCancelled) {
          if (res.ok && json.success && json.data?.isSuperAdmin) {
            login();
            setIsAuthorized(true);
            setIsVerifying(false);
          } else {
            const currentPath =
              typeof window !== "undefined"
                ? window.location.pathname + window.location.search
                : "/admin/vault";
            const loginTarget = `/login?admin=true&redirect=${encodeURIComponent(currentPath)}`;
            window.location.href = loginTarget;
          }
        }
      } catch {
        if (!isCancelled) {
          window.location.href = "/login?admin=true";
        }
      }
    }

    verifyAdminSession();

    return () => {
      isCancelled = true;
    };
  }, [login]);

  if (isVerifying || !isAuthorized) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-muted/40">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground font-mono">
            Verifying governance privileges...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-muted/40">
      <aside className="hidden md:block w-64 shrink-0 h-full">
        <AdminSidebar />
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
