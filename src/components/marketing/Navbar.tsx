"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { ArrowRight, LayoutDashboard, Menu, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function Navbar() {
  const [user, setUser] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    try {
      const supabase = createClient();

      // Check current user session
      supabase.auth.getUser().then(({ data }) => {
        if (data?.user) {
          setUser(data.user);
        }
      });

      // Listen for auth state changes
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user ?? null);
        if (
          session &&
          window.location.hash &&
          window.location.hash.includes("access_token=")
        ) {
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
    <header className="fixed top-4 left-4 right-4 z-50 transition-all duration-300">
      <div className="navbar-glass max-w-6xl mx-auto flex items-center justify-between px-5 sm:px-6 py-3 rounded-2xl">
        <Logo href="/" size="md" variant="purple" />

        <nav className="hidden md:flex items-center gap-1 sm:gap-2">
          <a
            href="#demo"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-300 hover:text-white hover:bg-white/5 transition-colors"
          >
            Live Demo
          </a>
          <a
            href="#how-it-works"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-300 hover:text-white hover:bg-white/5 transition-colors"
          >
            How It Works
          </a>
          <a
            href="#surfaces"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-300 hover:text-white hover:bg-white/5 transition-colors"
          >
            Surfaces
          </a>
          <a
            href="#compare"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-300 hover:text-white hover:bg-white/5 transition-colors"
          >
            Compare
          </a>
          <a
            href="#pricing"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-300 hover:text-white hover:bg-white/5 transition-colors"
          >
            Pricing
          </a>
          <a
            href="#faq"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-300 hover:text-white hover:bg-white/5 transition-colors"
          >
            FAQ
          </a>
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <Link
              href="/app/overview"
              className="inline-flex items-center gap-2 rounded-xl bg-[#8655F6] px-4 py-2 text-sm font-medium text-white shadow-[0_0_20px_rgba(134,85,246,0.35)] transition-all hover:bg-[#7C3AED]"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Go to Dashboard</span>
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-neutral-300 hover:text-white hover:bg-white/5 transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#8655F6] px-4 py-2 text-sm font-semibold text-white shadow-[0_0_20px_rgba(134,85,246,0.35)] transition-all hover:bg-[#7C3AED]"
              >
                <span>Start Tracking</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden text-neutral-300 hover:text-white p-1 rounded-lg"
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? (
            <X className="h-6 w-6" />
          ) : (
            <Menu className="h-6 w-6" />
          )}
        </button>
      </div>

      {/* Mobile menu dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden glass-panel-elevated max-w-6xl mx-auto mt-2 px-5 py-4 rounded-2xl flex flex-col gap-3">
          <a
            href="#demo"
            onClick={() => setMobileMenuOpen(false)}
            className="text-sm font-medium text-neutral-200 hover:text-white py-1.5"
          >
            Live Demo
          </a>
          <a
            href="#how-it-works"
            onClick={() => setMobileMenuOpen(false)}
            className="text-sm font-medium text-neutral-200 hover:text-white py-1.5"
          >
            How It Works
          </a>
          <a
            href="#surfaces"
            onClick={() => setMobileMenuOpen(false)}
            className="text-sm font-medium text-neutral-200 hover:text-white py-1.5"
          >
            Surfaces
          </a>
          <a
            href="#compare"
            onClick={() => setMobileMenuOpen(false)}
            className="text-sm font-medium text-neutral-200 hover:text-white py-1.5"
          >
            Compare
          </a>
          <a
            href="#pricing"
            onClick={() => setMobileMenuOpen(false)}
            className="text-sm font-medium text-neutral-200 hover:text-white py-1.5"
          >
            Pricing
          </a>
          <a
            href="#faq"
            onClick={() => setMobileMenuOpen(false)}
            className="text-sm font-medium text-neutral-200 hover:text-white py-1.5"
          >
            FAQ
          </a>
          <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
            {user ? (
              <Link
                href="/app/overview"
                className="w-full text-center rounded-xl bg-[#8655F6] px-4 py-2.5 text-sm font-medium text-white shadow-md"
              >
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="w-full text-center rounded-xl px-4 py-2 text-sm font-medium text-neutral-300 hover:bg-white/5"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="w-full text-center rounded-xl bg-[#8655F6] px-4 py-2.5 text-sm font-semibold text-white shadow-md"
                >
                  Start Tracking
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
