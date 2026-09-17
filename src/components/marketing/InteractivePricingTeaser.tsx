"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Sparkles, ArrowRight, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";

export function InteractivePricingTeaser() {
  const [isAnnual, setIsAnnual] = useState<boolean>(true);

  return (
    <section id="pricing" className="w-full py-20 px-4 relative overflow-hidden">
      <div className="container max-w-6xl mx-auto relative z-10">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Sparkles className="h-3.5 w-3.5" />
            <span>TRANSPARENT PRICING</span>
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white">
            Simple pricing for teams of <span className="text-emerald-400">every size</span>.
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 max-w-xl mx-auto">
            Start free with zero credit card required. Upgrade as your competitive landscape expands.
          </p>

          {/* Billing Cycle Switcher */}
          <div className="pt-4 flex items-center justify-center gap-3">
            <span className={`text-xs font-semibold ${!isAnnual ? "text-white" : "text-zinc-500"}`}>
              Monthly Billing
            </span>
            <button
              onClick={() => setIsAnnual(!isAnnual)}
              className="relative w-12 h-6 rounded-full bg-zinc-800 border border-white/20 p-0.5 transition-colors focus:outline-none"
            >
              <div
                className={`w-4 h-4 rounded-full bg-emerald-400 transition-transform ${
                  isAnnual ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
            <span className={`text-xs font-semibold flex items-center gap-1.5 ${isAnnual ? "text-white" : "text-zinc-500"}`}>
              <span>Annual Billing</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                SAVE 20%
              </span>
            </span>
          </div>
        </div>

        {/* 3 Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {/* Starter Plan */}
          <div className="rounded-2xl border border-white/10 bg-zinc-950/70 backdrop-blur-xl p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white">Starter</h3>
                <p className="text-xs text-zinc-400">For solo founders and early startups tracking primary rivals.</p>
              </div>

              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-extrabold font-mono text-white">
                  ${isAnnual ? "24" : "29"}
                </span>
                <span className="text-xs text-zinc-400">/month</span>
              </div>

              <ul className="space-y-2.5 text-xs text-zinc-300 pt-2 border-t border-white/10">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Up to 5 Competitor Domains</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Hourly Edge Crawl Frequency</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Standard Visual & Text Diffs</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Email Alerts</span>
                </li>
              </ul>
            </div>

            <Button asChild variant="outline" className="w-full border-white/15 hover:bg-white/10 text-white text-xs">
              <Link href="/signup">
                Start Monitoring Free
              </Link>
            </Button>
          </div>

          {/* Growth Pro (Featured Tier with Neon Glow) */}
          <div className="rounded-2xl border-2 border-emerald-500/50 bg-zinc-900/90 backdrop-blur-xl p-6 flex flex-col justify-between space-y-6 relative shadow-2xl shadow-emerald-500/20">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-emerald-500 text-zinc-950 font-mono text-[10px] font-bold uppercase tracking-wider">
              MOST POPULAR
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <span>Growth Pro</span>
                  <Zap className="h-4 w-4 text-emerald-400" />
                </h3>
                <p className="text-xs text-zinc-400">For scaling SaaS teams needing turnkey sales battlecards.</p>
              </div>

              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-extrabold font-mono text-emerald-400">
                  ${isAnnual ? "64" : "79"}
                </span>
                <span className="text-xs text-zinc-400">/month</span>
              </div>

              <ul className="space-y-2.5 text-xs text-zinc-200 pt-2 border-t border-white/10">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Up to 25 Competitor Domains</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Continuous 15-Minute Edge Crawls</span>
                </li>
                <li className="flex items-center gap-2 font-semibold text-emerald-300">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Gemini Motive Decoder Engine</span>
                </li>
                <li className="flex items-center gap-2 font-semibold text-emerald-300">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Turnkey Sales Counter-Scripts</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Instant Slack & Discord Dispatches</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Weekly Executive PDF Briefings</span>
                </li>
              </ul>
            </div>

            <Button asChild className="w-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs shadow-lg shadow-emerald-500/20">
              <Link href="/signup">
                Start Monitoring Free
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          {/* Scale Enterprise Plan */}
          <div className="rounded-2xl border border-white/10 bg-zinc-950/70 backdrop-blur-xl p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white">Scale &amp; Enterprise</h3>
                <p className="text-xs text-zinc-400">For multi-product companies requiring unlimited watchlist scale.</p>
              </div>

              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-extrabold font-mono text-white">
                  ${isAnnual ? "159" : "199"}
                </span>
                <span className="text-xs text-zinc-400">/month</span>
              </div>

              <ul className="space-y-2.5 text-xs text-zinc-300 pt-2 border-t border-white/10">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Unlimited Competitor Domains</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Sub-minute Edge Frequency</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Custom CRM & Webhook Webhooks</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>SAML 2.0 SSO & Role Access</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Dedicated Competitive Strategist</span>
                </li>
              </ul>
            </div>

            <Button asChild variant="outline" className="w-full border-white/15 hover:bg-white/10 text-white text-xs">
              <a href="mailto:contact@pruninglabs.com">
                Contact Sales
              </a>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
