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
    <div className="flex flex-col h-full border-r bg-card/50">
      <div className="p-4 md:p-6 flex items-center gap-2 shrink-0">
        <Radar className="h-6 w-6 text-primary" />
        <span className="font-semibold tracking-tight text-lg">
          Motivecho
        </span>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden py-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="px-3 text-[11px] font-semibold text-muted-foreground/70 uppercase tracking-wider">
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
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <item.icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive ? "text-primary" : "text-muted-foreground",
                      )}
                    />
                    <span>{item.label}</span>
                    {item.isPro && (
                      <Badge
                        variant="outline"
                        className="ml-auto text-[9px] px-1.5 py-0 bg-amber-500/10 text-amber-500 border-amber-500/30 font-bold"
                      >
                        PRO
                      </Badge>
                    )}
                  </Link>
                );
              })}
            </div>

            <div className="space-y-1">
              <div className="px-3 text-[11px] font-semibold text-muted-foreground/70 uppercase tracking-wider">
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
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <item.icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive ? "text-primary" : "text-muted-foreground",
                      )}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="space-y-1">
              <div className="px-3 text-[11px] font-semibold text-muted-foreground/70 uppercase tracking-wider">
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
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <item.icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive ? "text-primary" : "text-muted-foreground",
                      )}
                    />
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className="ml-auto inline-flex items-center justify-center rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">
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
        <div className="p-4 border-t shrink-0">
          <a
            href={adminUrl}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-xs font-semibold text-primary bg-primary/10 hover:bg-primary/20 transition-colors border border-primary/20"
          >
            <ShieldCheck className="h-4 w-4 text-primary" />
            Admin Subdomain Console
          </a>
        </div>
      )}
    </div>
  );
}
