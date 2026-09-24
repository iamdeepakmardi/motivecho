"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Radar,
  LayoutDashboard,
  Users,
  Flame,
  Globe,
  Settings,
  LogOut,
} from "lucide-react";
import { toast } from "sonner";

export function AppSidebar({
  userEmail,
  plan,
  subscriptionStatus = "none",
}: {
  userEmail: string;
  plan: string;
  subscriptionStatus?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      toast.success("Signed out");
      router.push("/login");
      router.refresh();
    } catch {
      router.push("/login");
    }
  };

  const navItems = [
    {
      name: "Overview",
      href: "/app/overview",
      icon: LayoutDashboard,
    },
    {
      name: "Competitors",
      href: "/app/competitors",
      icon: Users,
    },
    {
      name: "Changes & Motives",
      href: "/app/changes",
      icon: Flame,
    },
    {
      name: "Radar Vault",
      href: "/app/vault",
      icon: Globe,
    },
    {
      name: "Settings & Alerts",
      href: "/app/settings",
      icon: Settings,
    },
  ];

  return (
    <aside className="w-64 border-r border-neutral-200 bg-white flex flex-col justify-between shrink-0 h-screen sticky top-0">
      <div>
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-neutral-200/80">
          <Link
            href="/app/overview"
            className="flex items-center gap-2.5 group"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white shadow-sm border border-black/10 group-hover:scale-105 transition-transform">
              <Radar className="h-4 w-4 text-white" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-neutral-900">
              Motivecho
            </span>
          </Link>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
              subscriptionStatus === "active"
                ? "bg-purple-100 text-purple-700 border border-purple-200"
                : subscriptionStatus === "past_due"
                  ? "bg-amber-100 text-amber-700 border border-amber-200"
                  : "bg-neutral-100 text-neutral-600 border border-neutral-200"
            }`}
          >
            {subscriptionStatus === "active"
              ? "Pro"
              : subscriptionStatus === "past_due"
                ? "Past Due"
                : "Free"}
          </span>
        </div>

        {/* Navigation links */}
        <nav className="p-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 active:scale-[0.98] ${
                  isActive
                    ? "bg-neutral-900 text-white shadow-xs"
                    : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100/80"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* User profile & sign out */}
      <div className="p-4 border-t border-neutral-200/80">
        <div className="flex items-center justify-between gap-2 px-2 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-neutral-900 truncate">
              {userEmail}
            </p>
            <p className="text-[11px] text-neutral-500">
              {subscriptionStatus === "active"
                ? "Pro Intelligence"
                : subscriptionStatus === "past_due"
                  ? "Action Required"
                  : "Free Account"}
            </p>
          </div>
          <button
            onClick={handleSignOut}
            title="Sign out"
            className="p-1.5 text-neutral-400 hover:text-neutral-900 rounded-md hover:bg-neutral-100 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
