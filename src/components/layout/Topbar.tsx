"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Moon, Sun, Menu, Bell } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { AppSidebar } from "./AppSidebar";
import { AdminSidebar } from "./AdminSidebar";
import { useAppStore } from "@/lib/mock-data/store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRouter, usePathname } from "next/navigation";
import { getClientProfile } from "@/lib/auth/client";

interface UserProfile {
  name: string;
  email: string;
  role: string;
  isSuperAdmin?: boolean;
}

export function Topbar() {
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const alerts = useAppStore((state) => state.alerts);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const logout = useAppStore((state) => state.logout);

  const isAdmin =
    pathname.startsWith("/admin") ||
    Boolean(profile?.isSuperAdmin) ||
    (typeof window !== "undefined" &&
      (window.location.hostname.startsWith("admin.") ||
        window.location.hostname.startsWith("admin-")));

  useEffect(() => {
    getClientProfile().then((data) => {
      if (data) {
        setProfile(data);
      }
    });
  }, []);

  const unreadAlerts = alerts.filter((a) => !a.read).length;

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    logout();
    if (isAdmin) {
      window.location.href = "/login?admin=true";
    } else {
      router.push("/login");
    }
  };

  const displayName =
    profile?.name || (isAdmin ? "Platform Superadmin" : "Workspace User");
  const displayEmail =
    profile?.email || (isAdmin ? "admin@motivecho.com" : "user@motivecho.com");
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-4 border-b border-neutral-200/80 bg-white/80 px-4 backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-950/80 sm:px-6 shrink-0">
      <div className="md:hidden">
        <Sheet>
          <SheetTrigger
            render={<Button variant="ghost" size="icon" className="-ml-2" />}
          >
            <Menu className="h-5 w-5" />
            <span className="sr-only">Toggle navigation menu</span>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="p-0 w-64 border-r border-neutral-200/80 dark:border-neutral-800"
          >
            {isAdmin ? <AdminSidebar /> : <AppSidebar />}
          </SheetContent>
        </Sheet>
      </div>

      <div className="flex flex-1 items-center justify-end gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          className="text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800"
        >
          <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="relative text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800"
          onClick={() =>
            isAdmin
              ? router.push("/admin/vault/telemetry")
              : router.push("/app/alerts")
          }
        >
          <Bell className="h-4 w-4" />
          {unreadAlerts > 0 && (
            <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
          )}
          <span className="sr-only">View notifications</span>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                className="relative h-8 w-8 rounded-full p-0 ring-offset-2 hover:ring-2 hover:ring-neutral-200 dark:hover:ring-neutral-700"
              />
            }
          >
            <div className="flex h-full w-full items-center justify-center rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 font-semibold text-xs shadow-xs">
              {initials || "CR"}
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-56 rounded-xl border border-neutral-200/80 shadow-md dark:border-neutral-800"
            align="end"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal p-3">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none text-neutral-900 dark:text-neutral-100">
                    {displayName}
                  </p>
                  <p className="text-xs leading-none text-neutral-500">
                    {displayEmail}
                  </p>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="cursor-pointer text-xs font-medium"
                onClick={() =>
                  isAdmin
                    ? router.push("/admin/vault")
                    : router.push("/app/settings")
                }
              >
                Settings
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer text-xs font-medium text-red-600 dark:text-red-400"
                onClick={handleLogout}
              >
                Log out
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
