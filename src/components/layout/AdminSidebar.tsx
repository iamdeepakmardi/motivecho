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
  Layers,
  Cpu,
  Inbox,
  Sparkles,
  AlertOctagon,
  Database,
  History,
  Mail,
} from "lucide-react";
import { cn } from "@/lib/utils";

const governanceNav = [
  { href: "/admin/vault", label: "Radar Vault Registry", icon: Crown },
  { href: "/admin/vault/users", label: "Vault User Access", icon: Lock },
  { href: "/admin/users", label: "Workspace Tenants", icon: Users },
  { href: "/admin/competitors", label: "Global Competitors", icon: Target },
  { href: "/admin/billing", label: "Billing & MRR", icon: DollarSign },
  { href: "/admin/tiering", label: "Pricing & Tiering", icon: Layers },
  { href: "/admin/audit", label: "Audit & Impersonate", icon: History },
  { href: "/admin/settings", label: "Platform Secrets", icon: Settings },
];

const opsNav = [
  { href: "/admin/ops", label: "Ops Overview", icon: Activity },
  { href: "/admin/ops/queues", label: "Queues & DLQ", icon: Inbox },
  { href: "/admin/ops/crawler", label: "Browser & Storage", icon: Cpu },
  { href: "/admin/ops/ai", label: "AI & Diff Engine", icon: Sparkles },
  { href: "/admin/ops/scans", label: "Failed Scans Triage", icon: AlertOctagon },
  { href: "/admin/ops/redis", label: "Redis & Rate Limits", icon: Database },
  { href: "/admin/ops/email", label: "Email Delivery & Logs", icon: Mail },
];

export function AdminSidebar() {
  const pathname = usePathname();

  const handleBackToApp = (e: React.MouseEvent) => {
    if (typeof window !== "undefined" && window.location.hostname.startsWith("admin.")) {
      e.preventDefault();
      const mainHost = window.location.hostname.replace(/^admin\./, "");
      window.location.href = `${window.location.protocol}//${mainHost}/app/overview`;
    }
  };

  return (
    <div className="flex flex-col h-full border-r bg-card/50">
      <div className="p-4 md:p-6 flex items-center gap-2 shrink-0 border-b">
        <Radar className="h-6 w-6 text-primary" />
        <div>
          <span className="font-semibold tracking-tight text-base block leading-none">
            Admin Console
          </span>
          <span className="text-[10px] text-muted-foreground uppercase font-mono tracking-wider">
            Superadmin &amp; Ops
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-3 space-y-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        {/* Governance Section */}
        <div>
          <div className="px-3 pb-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Governance
          </div>
          <nav className="grid gap-0.5">
            {governanceNav.map((item) => {
              const isActive =
                item.href === "/admin/vault"
                  ? pathname === "/admin/vault"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <item.icon
                    className={cn(
                      "h-3.5 w-3.5",
                      isActive ? "text-primary" : "text-muted-foreground",
                    )}
                  />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Ops Section */}
        <div>
          <div className="px-3 pb-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center justify-between">
            <span>Engine Room (Ops)</span>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
          </div>
          <nav className="grid gap-0.5">
            {opsNav.map((item) => {
              const isActive =
                item.href === "/admin/ops"
                  ? pathname === "/admin/ops"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <item.icon
                    className={cn(
                      "h-3.5 w-3.5",
                      isActive ? "text-primary" : "text-muted-foreground",
                    )}
                  />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="p-4 border-t shrink-0">
        <Link
          href="/app/overview"
          onClick={handleBackToApp}
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Workspace App
        </Link>
      </div>
    </div>
  );
}
