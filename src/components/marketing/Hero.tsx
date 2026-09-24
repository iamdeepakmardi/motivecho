"use client";

import Link from "next/link";
import { ArrowRight, Sparkles, Flame, Check, ShieldAlert } from "lucide-react";

export function Hero() {
  return (
    <section className="relative overflow-hidden pt-20 pb-28 sm:pt-24 sm:pb-32 bg-white">
      {/* Background Radial Dot Grid */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] opacity-70 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        {/* Eyebrow badge */}
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-xs font-mono font-semibold text-neutral-800 shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>CONTINUOUS INTELLIGENCE PIPELINE</span>
          </div>
        </div>

        {/* Hero Title */}
        <div className="mt-6 text-center max-w-3xl mx-auto">
          <h1 className="font-display text-4xl sm:text-6xl font-medium tracking-tight text-neutral-900 leading-[1.12]">
            Competitor intelligence without the noise.
          </h1>
          <p className="mt-5 text-base sm:text-lg text-neutral-600 leading-relaxed max-w-2xl mx-auto">
            Motivecho watches competitor pricing, changelogs, and terms 24/7.
            Every detected update is filtered for noise, decoded for strategic
            motive, and armed with real-time sales battlecards.
          </p>

          {/* CTAs */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/signup"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg border border-black bg-black px-6 py-3 text-sm font-medium text-white shadow-sm transition-all hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200"
            >
              <span>Start Tracking Competitors</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#pricing"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg border border-neutral-200 bg-white px-6 py-3 text-sm font-medium text-neutral-800 shadow-sm transition-all hover:border-neutral-400 hover:ring-4 hover:ring-neutral-100"
            >
              <span>View Pricing ($39/mo)</span>
            </a>
          </div>

          <div className="mt-5 flex items-center justify-center gap-6 text-xs text-neutral-500">
            <span className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              20 Competitors Tracked
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              Hourly Automated Crawls
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              AI Sales Counter-Scripts
            </span>
          </div>
        </div>

        {/* Hero Interactive Mockup Card */}
        <div className="mt-14 max-w-4xl mx-auto">
          <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-2xl overflow-hidden ring-1 ring-neutral-900/5">
            {/* Window header */}
            <div className="flex items-center justify-between border-b border-neutral-200/70 bg-neutral-50/80 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
                  <div className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <div className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <div className="ml-3 flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-[11px] font-mono font-medium text-neutral-600 border border-neutral-200">
                  <span className="text-neutral-400">target:</span>
                  <span className="font-semibold text-neutral-900">
                    stripe.com/pricing
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                  <ShieldAlert className="h-3 w-3" />
                  THREAT SCORE 88/100
                </span>
              </div>
            </div>

            {/* Dashboard content preview */}
            <div className="p-6 sm:p-8 space-y-6">
              {/* Diff line comparison */}
              <div className="rounded-xl border border-neutral-200 bg-neutral-50/50 p-4 font-mono text-xs space-y-2">
                <div className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-2">
                  Verified HTML & Pricing Diff
                </div>
                <div className="flex items-start gap-2 text-red-700 bg-red-50/60 p-2 rounded border border-red-100">
                  <span className="select-none font-bold text-red-400">-</span>
                  <span>
                    Starter Plan: $0/month + 2.9% + 30¢ per transaction
                  </span>
                </div>
                <div className="flex items-start gap-2 text-emerald-800 bg-emerald-50/70 p-2 rounded border border-emerald-200">
                  <span className="select-none font-bold text-emerald-500">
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
                <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-purple-900 uppercase tracking-wider">
                    <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                    <span>Motive Decoded</span>
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-800 leading-relaxed">
                    Stripe is moving away from zero-margin micro-merchants to
                    optimize unit economics ahead of IPO. They are forcing a
                    base subscription floor to filter out inactive test
                    accounts.
                  </p>
                </div>

                {/* Amber Sales Script Card */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 uppercase tracking-wider">
                    <Flame className="h-3.5 w-3.5 text-amber-600" />
                    <span>Sales Counter-Script</span>
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-800 leading-relaxed">
                    &ldquo;When talking to early-stage SaaS prospects, highlight
                    Stripe&apos;s new $348/yr mandatory fee. Emphasize that our
                    pricing preserves true pay-as-you-grow terms.&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
