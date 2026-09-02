"use client";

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
  User,
  Crown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/lib/mock-data/store";
import { Badge } from "@/components/ui/badge";

const navItems = [
  { href: "/app/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/app/competitors", label: "Competitors", icon: Target },
  { href: "/app/vault", label: "Radar Vault", icon: Crown, isPro: true },
  { href: "/app/changes", label: "Changes", icon: Zap },
  { href: "/app/insights", label: "Insights", icon: Lightbulb },
  { href: "/app/alerts", label: "Alerts", icon: Bell },
  { href: "/app/reports", label: "Reports", icon: FileText },
  { href: "/app/monitoring", label: "Monitoring", icon: Activity },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { alerts } = useAppStore();
  const unreadAlerts = alerts.filter((a) => !a.read).length;

  return (
    <div className="flex flex-col h-full border-r bg-card/50">
      <div className="p-4 md:p-6 flex items-center gap-2">
        <Radar className="h-6 w-6 text-primary" />
        <span className="font-semibold tracking-tight text-lg">Radar</span>
      </div>

      <div className="flex-1 overflow-auto py-2">
        <nav className="grid gap-1 px-3">
          {navItems.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <item.icon
                  className={cn(
                    "h-4 w-4",
                    isActive ? "text-primary" : "text-muted-foreground",
                  )}
                />
                {item.label}
                {item.isPro && (
                  <Badge
                    variant="outline"
                    className="ml-auto text-[9px] px-1.5 py-0 bg-amber-500/10 text-amber-500 border-amber-500/30 font-bold"
                  >
                    PRO
                  </Badge>
                )}
                {item.label === "Alerts" && unreadAlerts > 0 && (
                  <Badge
                    variant="secondary"
                    className="ml-auto bg-primary/20 text-primary hover:bg-primary/20"
                  >
                    {unreadAlerts}
                  </Badge>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t">
        <Link
          href="/admin"
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted transition-colors"
        >
          <User className="h-4 w-4" />
          Admin Panel
        </Link>
      </div>
    </div>
  );
}
