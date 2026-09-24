"use client";

import Link from "next/link";
import {
  ArrowRight,
  Sparkles,
  Flame,
  Play,
  ShieldAlert,
  Check,
} from "lucide-react";

export function Hero() {
  return (
    <section className="relative min-h-[100vh] overflow-hidden pt-32 pb-24 md:pt-40 md:pb-28 flex flex-col items-center justify-center">
      {/* Cinematic Mesh Gradient Background */}
      <div className="mesh-gradient-bg" />

      <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 text-center flex flex-col items-center">
        {/* Eyebrow Pill Badge */}
        <a
          href="#how-it-works"
          className="group relative inline-flex items-center gap-2.5 px-4 py-1.5 mb-8 text-xs font-semibold text-neutral-300 rounded-full transition-all duration-300 hover:text-white bg-white/5 border border-white/10 hover:border-[#8655F6]/50 hover:bg-[#8655F6]/10 overflow-hidden cursor-pointer backdrop-blur-md"
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#8655F6] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#8655F6] shadow-[0_0_8px_rgba(134,85,246,0.9)]" />
          </span>
          <span className="font-mono uppercase tracking-wider text-[11px] text-purple-200">
            Autonomous Competitor Surveillance &bull; Noise-Free
          </span>
          <ArrowRight className="w-3 h-3 text-neutral-400 group-hover:translate-x-0.5 transition-transform" />
        </a>

        {/* Hero Headline */}
        <h1 className="font-heading text-4xl sm:text-6xl md:text-7xl font-extrabold text-white leading-[1.08] tracking-tight mb-6">
          Competitor intelligence <br className="hidden sm:block" />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8655F6] via-[#C084FC] to-[#8655F6] drop-shadow-[0_0_30px_rgba(134,85,246,0.4)]">
            without the noise.
          </span>
        </h1>

        {/* Sub-headline */}
        <p className="text-base sm:text-lg md:text-xl text-neutral-400 max-w-2xl mx-auto leading-relaxed mb-10">
          Motivecho watches competitor pricing, changelogs, and positioning
          24/7. Every detected update is filtered for noise, decoded for
          strategic motive, and armed with real-time sales battlecards.
        </p>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row items-center w-full sm:w-auto gap-4 justify-center mb-8">
          <Link
            href="/signup"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#8655F6] px-8 py-3.5 text-base font-bold text-white shadow-[0_0_30px_rgba(134,85,246,0.4)] transition-all duration-300 hover:bg-[#7C3AED] hover:shadow-[0_0_40px_rgba(134,85,246,0.6)] cursor-pointer group"
          >
            <span>Start Tracking Competitors</span>
            <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
          </Link>
          <a
            href="#demo"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl glass-panel px-7 py-3.5 text-base font-semibold text-neutral-200 hover:text-white hover:bg-white/10 transition-all duration-300 border border-white/10"
          >
            <Play className="h-4 w-4 text-[#C084FC] fill-[#C084FC]/20" />
            <span>See a live example</span>
          </a>
        </div>

        {/* Trust Badges */}
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-neutral-400 mb-14">
          <span className="flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5 text-[#8655F6]" />
            20 Competitors Tracked
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5 text-[#8655F6]" />
            Hourly Automated Crawls
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5 text-[#8655F6]" />
            AI Sales Counter-Scripts
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5 text-[#8655F6]" />
            Instant Radar Vault Backfill
          </span>
        </div>

        {/* Live Simulation Card (Stripe Pricing Diff) */}
        <div className="w-full max-w-4xl mx-auto text-left">
          <div className="rounded-2xl glass-panel-elevated overflow-hidden border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.7)]">
            {/* Window Chrome Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-black/40 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
                  <div className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
                  <div className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
                </div>
                <div className="ml-3 flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1 text-[11px] font-mono text-neutral-300 border border-white/10">
                  <span className="text-neutral-500">target:</span>
                  <span className="font-semibold text-white">
                    stripe.com/pricing
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8655F6]/15 border border-[#8655F6]/40 px-3 py-0.5 text-[11px] font-mono font-bold text-[#C084FC]">
                  <ShieldAlert className="h-3 w-3 text-[#C084FC]" />
                  <span>THREAT SCORE 88/100</span>
                </span>
              </div>
            </div>

            {/* Dashboard Content Preview */}
            <div className="p-5 sm:p-7 space-y-5 bg-[#09090B]/60">
              {/* Diff Line Comparison with High Contrast */}
              <div className="rounded-xl border border-white/10 bg-black/50 p-4 font-mono text-xs space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mb-2">
                  <span>Verified HTML & Pricing Diff</span>
                  <span className="text-[10px] text-neutral-500 lowercase">
                    normalized DOM AST
                  </span>
                </div>
                <div className="flex items-start gap-2.5 text-red-300 bg-red-950/30 p-2.5 rounded-lg border border-red-900/40">
                  <span className="select-none font-bold text-red-400">-</span>
                  <span>
                    Starter Plan: $0/month + 2.9% + 30¢ per transaction
                  </span>
                </div>
                <div className="flex items-start gap-2.5 text-emerald-300 bg-emerald-950/30 p-2.5 rounded-lg border border-emerald-900/40">
                  <span className="select-none font-bold text-emerald-400">
                    +
                  </span>
                  <span>
                    Starter Plan: $29/month + 2.4% + 30¢ (Billed annually or
                    $35/mo)
                  </span>
                </div>
              </div>

              {/* Two Column Motive + Sales Script */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Purple Motive Card */}
                <div className="rounded-xl border border-[#8655F6]/35 bg-[#8655F6]/10 p-4 space-y-2 backdrop-blur-md">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#C084FC] uppercase tracking-wider">
                    <Sparkles className="h-3.5 w-3.5 text-[#C084FC]" />
                    <span>Motive Decoded (Gemini 2.0 Flash)</span>
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed">
                    Stripe is moving away from zero-margin micro-merchants to
                    optimize unit economics ahead of IPO. They are forcing a
                    base subscription floor to filter out inactive test accounts
                    and lift ARPU.
                  </p>
                </div>

                {/* Tactical Sales Script Card */}
                <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-2 backdrop-blur-md">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300 uppercase tracking-wider">
                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                    <span>Sales Counter-Script</span>
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed italic">
                    &ldquo;When talking to early-stage SaaS prospects, highlight
                    Stripe&apos;s new $348/yr mandatory fee. Emphasize that our
                    pricing preserves true pay-as-you-grow terms with zero
                    upfront lock-in.&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4-Metric Counter Strip */}
        <div className="w-full max-w-4xl mx-auto mt-16 pt-10 border-t border-white/10 grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="text-center">
            <div className="font-heading text-3xl sm:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-neutral-400">
              97%
            </div>
            <p className="text-xs text-neutral-400 mt-1 uppercase tracking-wider">
              False Positives Filtered
            </p>
          </div>
          <div className="text-center">
            <div className="font-heading text-3xl sm:text-4xl font-extrabold text-[#C084FC]">
              24/7
            </div>
            <p className="text-xs text-neutral-400 mt-1 uppercase tracking-wider">
              Stealth Browser Crawls
            </p>
          </div>
          <div className="text-center">
            <div className="font-heading text-3xl sm:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-neutral-400">
              &lt;60s
            </div>
            <p className="text-xs text-neutral-400 mt-1 uppercase tracking-wider">
              Radar Vault Backfill
            </p>
          </div>
          <div className="text-center">
            <div className="font-heading text-3xl sm:text-4xl font-extrabold text-[#8655F6]">
              1-Click
            </div>
            <p className="text-xs text-neutral-400 mt-1 uppercase tracking-wider">
              Sales Battlecards
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
