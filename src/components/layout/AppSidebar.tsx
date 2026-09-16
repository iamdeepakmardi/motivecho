"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Radar,
  LayoutDashboard,
  Target,
  Zap,
  Lightbulb,
  Bell,
  FileText,
  Activity,
  Settings,
  ShieldCheck,
  Crown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/lib/mock-data/store";
import { Badge } from "@/components/ui/badge";
import { getClientProfile } from "@/lib/auth/client";


export function AppSidebar() {
  const pathname = usePathname();
  const { alerts } = useAppStore();
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminUrl, setAdminUrl] = useState("/admin");

  const unreadAlerts = alerts.filter((a) => !a.read).length;

  useEffect(() => {
    getClientProfile()
      .then((data) => {
        if (data?.isSuperAdmin) {
          setIsAdmin(true);
        }
      })
      .catch(() => {});

    const timer = setTimeout(() => {
      if (typeof window !== "undefined") {
        const host = window.location.host;
        if (!host.startsWith("admin.")) {
          setAdminUrl(`${window.location.protocol}//admin.${host}`);
        }
      }
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="flex flex-col h-full border-r border-neutral-200/80 bg-white dark:bg-neutral-950 dark:border-neutral-800">
      <div className="p-4 md:p-6 flex items-center gap-2.5 shrink-0">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white border border-black/10 shadow-sm">
          <Radar className="h-4 w-4" />
        </div>
        <span className="font-semibold tracking-tight text-lg text-neutral-900 dark:text-white font-display">
          Motivecho
        </span>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden py-2 px-3 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <div className="space-y-5">
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-mono font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
              Intelligence
            </div>
            {[
              { href: "/app/overview", label: "Overview", icon: LayoutDashboard },
              { href: "/app/competitors", label: "Competitors", icon: Target },
              { href: "/app/changes", label: "Changes", icon: Zap },
              { href: "/app/vault", label: "Radar Vault", icon: Crown, isPro: true },
            ].map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-neutral-100 text-neutral-900 font-semibold dark:bg-neutral-800 dark:text-white"
                      : "text-neutral-600 hover:bg-neutral-100/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800/60 dark:hover:text-white",
                  )}
                >
                  <item.icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive
                        ? "text-neutral-900 dark:text-white"
                        : "text-neutral-400 dark:text-neutral-500",
                    )}
                  />
                  <span>{item.label}</span>
                  {item.isPro && (
                    <Badge
                      variant="outline"
                      className="ml-auto text-[9px] font-mono font-bold px-1.5 py-0 bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50"
                    >
                      PRO
                    </Badge>
                  )}
                </Link>
              );
            })}
          </div>

          <div className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-mono font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
              Analysis
            </div>
            {[
              { href: "/app/insights", label: "Insights", icon: Lightbulb },
              { href: "/app/reports", label: "Reports", icon: FileText },
            ].map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-neutral-100 text-neutral-900 font-semibold dark:bg-neutral-800 dark:text-white"
                      : "text-neutral-600 hover:bg-neutral-100/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800/60 dark:hover:text-white",
                  )}
                >
                  <item.icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive
                        ? "text-neutral-900 dark:text-white"
                        : "text-neutral-400 dark:text-neutral-500",
                    )}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-mono font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
              Workspace
            </div>
            {[
              { href: "/app/alerts", label: "Alerts", icon: Bell, badge: unreadAlerts > 0 ? unreadAlerts : null },
              { href: "/app/monitoring", label: "Monitoring", icon: Activity },
              { href: "/app/settings", label: "Settings", icon: Settings },
            ].map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-neutral-100 text-neutral-900 font-semibold dark:bg-neutral-800 dark:text-white"
                      : "text-neutral-600 hover:bg-neutral-100/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800/60 dark:hover:text-white",
                  )}
                >
                  <item.icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive
                        ? "text-neutral-900 dark:text-white"
                        : "text-neutral-400 dark:text-neutral-500",
                    )}
                  />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className="ml-auto inline-flex items-center justify-center rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 px-1.5 py-0.2 text-[10px] font-mono font-semibold">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {isAdmin && (
        <div className="p-3 border-t border-neutral-200/80 dark:border-neutral-800 shrink-0">
          <a
            href={adminUrl}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-neutral-800 dark:text-neutral-200 bg-neutral-100 hover:bg-neutral-200/80 dark:bg-neutral-900 dark:hover:bg-neutral-800 transition-colors border border-neutral-200/80 dark:border-neutral-700"
          >
            <ShieldCheck className="h-4 w-4 text-neutral-700 dark:text-neutral-300" />
            Admin Subdomain Console
          </a>
        </div>
      )}
    </div>
  );
}
