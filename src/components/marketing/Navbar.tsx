"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Radar, ArrowRight, LayoutDashboard } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function Navbar() {
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    try {
      const supabase = createClient();

      // Check current user session
      supabase.auth.getUser().then(({ data }) => {
        if (data?.user) {
          setUser(data.user);
        }
      });

      // Listen for auth state changes (including hash token exchanges)
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user ?? null);
        if (session && window.location.hash && window.location.hash.includes("access_token=")) {
          // If arrived via hash fragment, route into application
          window.location.href = "/app/overview";
        }
      });

      return () => {
        subscription.unsubscribe();
      };
    } catch {
      // Fallback gracefully if Supabase client cannot be initialized
    }
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-neutral-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white shadow-sm border border-black/10 group-hover:scale-105 transition-transform">
            <Radar className="h-4 w-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-neutral-900">
            Motivecho
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          <a
            href="#how-it-works"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100/70 transition-colors"
          >
            How It Works
          </a>
          <a
            href="#pricing"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100/70 transition-colors"
          >
            Pricing
          </a>
          <a
            href="#faq"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100/70 transition-colors"
          >
            FAQ
          </a>
          <Link
            href={user ? "/app/overview" : "/login"}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100/70 transition-colors"
          >
            Radar Vault
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <Link
              href="/app/overview"
              className="inline-flex items-center gap-1.5 rounded-lg border border-black bg-black px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Go to Dashboard</span>
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100/70 transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 rounded-lg border border-black bg-black px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200"
              >
                <span>Start Tracking</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
