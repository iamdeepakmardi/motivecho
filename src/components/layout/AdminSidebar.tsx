"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Radar,
  Globe,
  Sparkles,
  ShieldCheck,
  Activity,
  ArrowLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";

const vaultNav = [
  {
    href: "/admin/vault",
    label: "Sites & Registry",
    icon: Globe,
    exactMatch: true,
  },
  {
    href: "/admin/vault/timeline",
    label: "Intelligence Stream",
    icon: Sparkles,
    exactMatch: false,
  },
  {
    href: "/admin/vault/users",
    label: "User Access",
    icon: ShieldCheck,
    exactMatch: false,
  },
  {
    href: "/admin/vault/telemetry",
    label: "Crawler Telemetry",
    icon: Activity,
    exactMatch: false,
  },
];

export function AdminSidebar() {
  const pathname = usePathname();

  const handleBackToApp = (e: React.MouseEvent) => {
    if (
      typeof window !== "undefined" &&
      window.location.hostname.startsWith("admin.")
    ) {
      e.preventDefault();
      const mainHost = window.location.hostname.replace(/^admin\./, "");
      window.location.href = `${window.location.protocol}//${mainHost}/app/overview`;
    }
  };

  return (
    <div className="flex flex-col h-full border-r bg-card/50">
      {/* Brand Header */}
      <div className="p-4 md:p-6 flex items-center gap-3 shrink-0 border-b">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white shadow-sm shrink-0">
          <Radar className="h-4 w-4" />
        </div>
        <div>
          <span className="font-semibold tracking-tight text-sm block leading-none text-foreground">
            Radar Vault
          </span>
          <span className="text-[10px] text-muted-foreground uppercase font-mono tracking-wider">
            Command Center
          </span>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden py-4 px-3 space-y-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <div className="px-2 pb-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-widest font-mono">
          Vault Modules
        </div>
        <nav className="grid gap-0.5">
          {vaultNav.map((item) => {
            const isActive = item.exactMatch
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-150",
                  isActive
                    ? "bg-neutral-900 text-white shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <item.icon
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    isActive ? "text-white" : "text-muted-foreground",
                  )}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Divider */}
        <div className="border-t border-neutral-200/80 my-3" />

        {/* Status section */}
        <div className="px-2 pb-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-widest font-mono">
          Status
        </div>
        <div className="rounded-lg border border-emerald-200/60 bg-emerald-50/50 px-3 py-2.5 space-y-1">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="text-[11px] font-mono font-semibold text-emerald-800 uppercase tracking-wide">
              Worker Active
            </span>
          </div>
          <div className="text-[10px] text-emerald-700/70 font-mono">
            24/7 Monitoring • Hourly Crawl
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="p-3 border-t shrink-0">
        <Link
          href="/app/overview"
          onClick={handleBackToApp}
          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
          Back to Workspace App
        </Link>
      </div>
    </div>
  );
}
