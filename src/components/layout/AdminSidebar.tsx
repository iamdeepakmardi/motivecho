"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Radar,
  Users,
  Target,
  Activity,
  DollarSign,
  Settings,
  ArrowLeft,
  Crown,
  Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/admin/vault", label: "Radar Vault Registry", icon: Crown },
  { href: "/admin/vault/users", label: "Vault User Access", icon: Lock },
  { href: "/admin/users", label: "Workspace Users", icon: Users },
  { href: "/admin/competitors", label: "Global Competitors", icon: Target },
  { href: "/admin/monitoring", label: "Monitoring Health", icon: Activity },
  { href: "/admin/billing", label: "Billing", icon: DollarSign },
  { href: "/admin/settings", label: "Platform Settings", icon: Settings },
];

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <div className="flex flex-col h-full border-r bg-card/50">
      <div className="p-4 md:p-6 flex items-center gap-2 shrink-0">
        <Radar className="h-6 w-6 text-primary" />
        <span className="font-semibold tracking-tight text-lg">
          Admin Console
        </span>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden py-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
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
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t shrink-0">
        <Link
          href="/app"
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to App
        </Link>
      </div>
    </div>
  );
}
