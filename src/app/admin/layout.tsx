"use client";

import { useEffect, useSyncExternalStore } from "react";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { Topbar } from "@/components/layout/Topbar";
import { useAppStore } from "@/lib/mock-data/store";
import { useRouter } from "next/navigation";

const emptySubscribe = () => () => {};

export default function AdminShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isLoggedIn } = useAppStore();
  const router = useRouter();
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (isMounted && !isLoggedIn) {
      router.push("/login");
    }
  }, [isMounted, isLoggedIn, router]);

  if (!isMounted || !isLoggedIn) {
    return null;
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
