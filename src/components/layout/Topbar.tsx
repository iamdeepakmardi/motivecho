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

  const displayName = profile?.name || (isAdmin ? "Platform Superadmin" : "Workspace User");
  const displayEmail = profile?.email || (isAdmin ? "admin@motivecho.com" : "user@motivecho.com");
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-4 border-b bg-background/95 px-4 backdrop-blur sm:px-6 shrink-0">
      <div className="md:hidden">
        <Sheet>
          <SheetTrigger
            render={<Button variant="ghost" size="icon" className="-ml-2" />}
          >
            <Menu className="h-5 w-5" />
            <span className="sr-only">Toggle navigation menu</span>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-64">
            {isAdmin ? <AdminSidebar /> : <AppSidebar />}
          </SheetContent>
        </Sheet>
      </div>

      <div className="flex flex-1 items-center justify-end gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
        >
          <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="relative"
          onClick={() => (isAdmin ? router.push("/admin/ops/queues") : router.push("/app/alerts"))}
        >
          <Bell className="h-5 w-5" />
          {unreadAlerts > 0 && (
            <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </span>
          )}
          <span className="sr-only">View notifications</span>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                className="relative h-8 w-8 rounded-full"
              />
            }
          >
            <div className="flex h-full w-full items-center justify-center rounded-full bg-primary/10 text-primary font-medium text-xs">
              {initials || "CR"}
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{displayName}</p>
                  <p className="text-xs leading-none text-muted-foreground">
                    {displayEmail}
                  </p>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={() => (isAdmin ? router.push("/admin/settings") : router.push("/app/settings"))}
              >
                Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleLogout}>Log out</DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
