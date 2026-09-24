import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/Logo";

export function Footer() {
  return (
    <footer className="bg-[#09090B] text-white pt-20 pb-12 relative overflow-hidden border-t border-white/10">
      {/* Cinematic Ambient Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[700px] h-[300px] bg-[#8655F6]/15 rounded-full blur-[140px] pointer-events-none" />

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
        {/* Bottom CTA Banner */}
        <div className="glass-panel-elevated p-10 sm:p-14 rounded-3xl border border-white/10 text-center max-w-4xl mx-auto mb-20 shadow-2xl relative overflow-hidden">
          <div className="relative z-10 max-w-2xl mx-auto">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#C084FC] mb-3 inline-block">
              READY IN 60 SECONDS
            </span>
            <h2 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-white mb-5 leading-tight">
              Never lose a deal to silent{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8655F6] via-[#C084FC] to-[#8655F6]">
                competitor updates.
              </span>
            </h2>
            <p className="text-base sm:text-lg text-neutral-400 mb-8 leading-relaxed">
              Deploy continuous competitor monitoring today. Catch pricing
              hikes, stealth feature pivots, and unannounced terms before your
              sales team gets blindsided.
            </p>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-xl bg-[#8655F6] px-8 py-4 text-base font-bold text-white shadow-[0_0_30px_rgba(134,85,246,0.4)] transition-all hover:bg-[#7C3AED] hover:shadow-[0_0_40px_rgba(134,85,246,0.6)] cursor-pointer"
            >
              <span>Start Tracking Competitors</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Footer Bottom Bar */}
        <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-6 text-xs text-neutral-400">
          <div className="flex items-center gap-3">
            <Logo href="/" size="sm" variant="purple" />
            <span className="text-neutral-500">
              &copy; {new Date().getFullYear()} Motivecho Intelligence Inc. All
              rights reserved.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-6 font-medium">
            <a href="#demo" className="hover:text-white transition-colors">
              Product Demo
            </a>
            <a
              href="#how-it-works"
              className="hover:text-white transition-colors"
            >
              How It Works
            </a>
            <a href="#pricing" className="hover:text-white transition-colors">
              Pricing
            </a>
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
          </div>
        </div>
      </div>
    </footer>
  );
}
