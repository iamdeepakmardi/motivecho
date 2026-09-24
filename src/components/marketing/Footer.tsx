import Link from "next/link";
import { Radar, ArrowRight } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-neutral-950 text-white pt-24 pb-12 rounded-t-[2.5rem] sm:rounded-t-[3.5rem] relative overflow-hidden">
      {/* Ambient Grid overlay */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:24px_24px] opacity-40" />

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
        {/* Dark Section CTA */}
        <div className="text-center max-w-2xl mx-auto mb-20">
          <h2 className="font-display text-3xl sm:text-5xl font-medium tracking-tight text-white mb-5">
            Never lose a deal to silent competitor updates.
          </h2>
          <p className="text-base sm:text-lg text-neutral-400 mb-8 leading-relaxed">
            Deploy continuous competitor monitoring in 60 seconds. Continuous
            intelligence pipeline for modern software teams.
          </p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 rounded-lg border border-white bg-white px-7 py-3 text-sm font-semibold text-neutral-950 shadow-sm transition-all hover:bg-neutral-100 hover:ring-4 hover:ring-white/20"
          >
            <span>Start Tracking Competitors</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Footer bottom bar */}
        <div className="pt-8 border-t border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-400">
          <div className="flex items-center gap-2.5">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-black text-white shadow-sm border border-neutral-800">
              <Radar className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="font-display font-semibold text-white">
              Motivecho
            </span>
            <span className="text-neutral-500">
              &copy; {new Date().getFullYear()} Motivecho Intelligence Inc.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <Link
              href="/privacy"
              className="hover:text-white transition-colors"
            >
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-white transition-colors">
              Terms of Service
            </Link>
            <Link href="/login" className="hover:text-white transition-colors">
              Sign In
            </Link>
            <Link href="/signup" className="hover:text-white transition-colors">
              Get Started
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
