"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Activity, ArrowRight } from "lucide-react";
import { useAppStore } from "@/lib/mock-data/store";

export function MarketingNav() {
  const { isLoggedIn } = useAppStore();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-zinc-950/80 backdrop-blur-xl supports-[backdrop-filter]:bg-zinc-950/60">
      <div className="container flex h-16 max-w-6xl mx-auto items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center space-x-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform shadow-sm shadow-emerald-500/20">
              <Activity className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold tracking-tight text-white text-base">
                Motivecho
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold">
                AI
              </span>
            </div>
          </Link>
          <nav className="hidden md:flex items-center space-x-6 text-xs font-medium text-zinc-400">
            <a
              href="#live-diff-studio"
              className="hover:text-white transition-colors"
            >
              Diff Studio
            </a>
            <Link
              href="/features"
              className="hover:text-white transition-colors"
            >
              Features
            </Link>
            <Link
              href="/pricing"
              className="hover:text-white transition-colors"
            >
              Pricing
            </Link>
            <Link
              href="/about"
              className="hover:text-white transition-colors"
            >
              About
            </Link>
          </nav>
        </div>
        <div className="flex items-center space-x-3">
          {isLoggedIn ? (
            <Button asChild size="sm" className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs h-9">
              <Link href="/app">Go to App</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="text-zinc-300 hover:text-white text-xs h-9">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild size="sm" className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs h-9 shadow-md shadow-emerald-500/20">
                <Link href="/signup">
                  Start Free
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

