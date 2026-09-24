"use client";

import { useState } from "react";
import {
  Sparkles,
  Flame,
  ShieldAlert,
  ArrowRight,
  Eye,
  Layers,
  History,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  Sliders,
} from "lucide-react";

export function ProductDemo() {
  const [activeTab, setActiveTab] = useState<"detail" | "dashboard" | "vault">(
    "detail",
  );
  const [sliderPosition, setSliderPosition] = useState(50); // 0 to 100%

  return (
    <section
      id="demo"
      className="py-24 sm:py-32 relative overflow-hidden bg-[#09090B]"
    >
      {/* Background glow effects */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-[#8655F6]/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-mono font-semibold text-[#C084FC] mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8655F6] animate-pulse" />
            <span>INTERACTIVE PRODUCT WALKTHROUGH</span>
          </div>
          <h2 className="font-heading text-3xl sm:text-5xl font-bold text-white tracking-tight leading-tight">
            See exactly what changed,{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8655F6] via-[#C084FC] to-[#8655F6]">
              and why it matters.
            </span>
          </h2>
          <p className="mt-4 text-base sm:text-lg text-neutral-400 leading-relaxed">
            Generic monitoring tools flood your inbox with raw pixel diffs and
            broken formatting. Motivecho captures high-fidelity browser
            screenshots, parses normalized DOM ASTs, decodes the
            competitor&apos;s strategic motive, and writes instant sales
            battlecards.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex justify-center mb-10">
          <div className="glass-panel p-1.5 rounded-2xl inline-flex flex-wrap gap-1 sm:gap-2 border border-white/10">
            <button
              onClick={() => setActiveTab("detail")}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                activeTab === "detail"
                  ? "bg-[#8655F6] text-white shadow-[0_0_20px_rgba(134,85,246,0.4)]"
                  : "text-neutral-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Sliders className="h-4 w-4" />
              <span>Change Detail & Visual Diff Slider</span>
            </button>

            <button
              onClick={() => setActiveTab("dashboard")}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                activeTab === "dashboard"
                  ? "bg-[#8655F6] text-white shadow-[0_0_20px_rgba(134,85,246,0.4)]"
                  : "text-neutral-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>Competitors Command Center</span>
            </button>

            <button
              onClick={() => setActiveTab("vault")}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                activeTab === "vault"
                  ? "bg-[#8655F6] text-white shadow-[0_0_20px_rgba(134,85,246,0.4)]"
                  : "text-neutral-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <History className="h-4 w-4" />
              <span>Radar Vault & Archive</span>
            </button>
          </div>
        </div>

        {/* TAB 1: Change Detail & Visual Slider */}
        {activeTab === "detail" && (
          <div className="glass-panel-elevated rounded-2xl border border-white/10 overflow-hidden shadow-2xl animate-fade-in">
            {/* Top Bar */}
            <div className="flex flex-wrap items-center justify-between border-b border-white/10 bg-black/60 px-5 py-3.5 gap-3">
              <div className="flex items-center gap-3">
                <div className="flex gap-1.5">
                  <div className="h-3 w-3 rounded-full bg-red-500/80" />
                  <div className="h-3 w-3 rounded-full bg-amber-500/80" />
                  <div className="h-3 w-3 rounded-full bg-emerald-500/80" />
                </div>
                <div className="flex items-center gap-2 text-xs font-mono text-neutral-300">
                  <span className="text-neutral-500">Event #8291:</span>
                  <span className="font-semibold text-white">
                    Linear Pricing & Packaging Shift
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#8655F6]/15 border border-[#8655F6]/40 px-3 py-1 text-xs font-mono font-bold text-[#C084FC]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  THREAT: 92/100 HIGH
                </span>
                <span className="text-xs text-neutral-400 font-mono hidden sm:inline">
                  Captured 14m ago
                </span>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-8 bg-[#09090B]/80">
              {/* Interactive Before / After Visual Comparison */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                    <Eye className="h-4 w-4 text-[#8655F6]" />
                    <span>Visual Change Slider &bull; Drag to compare</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono">
                    <span className="text-red-400 font-semibold">
                      &larr; BEFORE (Aug 24)
                    </span>
                    <span className="text-emerald-400 font-semibold">
                      AFTER (Sep 24) &rarr;
                    </span>
                  </div>
                </div>

                {/* Slider Container */}
                <div className="relative h-[280px] sm:h-[340px] rounded-xl overflow-hidden border border-white/10 select-none bg-neutral-950">
                  {/* BEFORE VIEW (Background layer) */}
                  <div className="absolute inset-0 p-6 flex flex-col justify-between bg-gradient-to-br from-neutral-900 via-neutral-950 to-neutral-900">
                    <div className="flex justify-between items-center pb-3 border-b border-white/5">
                      <div className="font-bold text-neutral-300 text-sm">
                        Linear Plans (Previous Version)
                      </div>
                      <span className="text-xs font-mono text-neutral-500">
                        Tier: Free & Standard
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 rounded-lg bg-white/5 border border-white/10 space-y-2 opacity-80">
                        <div className="text-xs font-bold text-neutral-400">
                          FREE TIER
                        </div>
                        <div className="text-2xl font-extrabold text-white">
                          $0
                        </div>
                        <p className="text-xs text-neutral-400">
                          Up to 250 active issues, unlimited members, free
                          forever.
                        </p>
                        <span className="inline-block px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                          NO CREDIT CARD REQUIRED
                        </span>
                      </div>
                      <div className="p-4 rounded-lg bg-white/5 border border-white/10 space-y-2 opacity-80">
                        <div className="text-xs font-bold text-neutral-400">
                          STANDARD
                        </div>
                        <div className="text-2xl font-extrabold text-white">
                          $8/mo
                        </div>
                        <p className="text-xs text-neutral-400">
                          Unlimited issues, file uploads, integrations.
                        </p>
                      </div>
                    </div>
                    <div className="text-[11px] text-neutral-500 font-mono">
                      * Status: Free tier open to all public registrations.
                    </div>
                  </div>

                  {/* AFTER VIEW (Clipped foreground layer) */}
                  <div
                    className="absolute inset-0 p-6 flex flex-col justify-between bg-gradient-to-br from-purple-950/40 via-neutral-950 to-neutral-900 border-r border-[#8655F6]"
                    style={{
                      clipPath: `inset(0 ${100 - sliderPosition}% 0 0)`,
                    }}
                  >
                    <div className="flex justify-between items-center pb-3 border-b border-white/5">
                      <div className="font-bold text-[#C084FC] text-sm">
                        Linear Plans (NEW UPDATE DETECTED)
                      </div>
                      <span className="text-xs font-mono text-[#8655F6] font-bold">
                        UPDATED TODAY
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 rounded-lg bg-red-950/30 border border-red-500/40 space-y-2">
                        <div className="text-xs font-bold text-red-300">
                          FREE TIER (RESTRICTED)
                        </div>
                        <div className="text-2xl font-extrabold text-white">
                          $0
                        </div>
                        <p className="text-xs text-neutral-300">
                          Capped at{" "}
                          <strong className="text-red-400">
                            3 users maximum
                          </strong>
                          . Issue history wiped after 30 days.
                        </p>
                        <span className="inline-block px-2 py-0.5 rounded bg-red-500/20 text-red-300 text-[10px] font-bold">
                          HARD SEAT LIMIT ENFORCED
                        </span>
                      </div>
                      <div className="p-4 rounded-lg bg-[#8655F6]/20 border border-[#8655F6]/50 space-y-2">
                        <div className="text-xs font-bold text-[#C084FC]">
                          STANDARD (PRICE HIKE)
                        </div>
                        <div className="text-2xl font-extrabold text-white">
                          $12/mo
                        </div>
                        <p className="text-xs text-neutral-300">
                          Increased from $8 to $12/seat. Annual billing
                          mandatory for discount.
                        </p>
                      </div>
                    </div>
                    <div className="text-[11px] text-purple-300 font-mono">
                      * Motivecho verified: 50% price increase + aggressive
                      freemium gating.
                    </div>
                  </div>

                  {/* Interactive Handle Line */}
                  <div
                    className="absolute top-0 bottom-0 w-1 bg-[#8655F6] shadow-[0_0_15px_rgba(134,85,246,0.9)] cursor-ew-resize flex items-center justify-center pointer-events-none"
                    style={{ left: `${sliderPosition}%` }}
                  >
                    <div className="h-8 w-8 rounded-full bg-[#8655F6] border-2 border-white shadow-xl flex items-center justify-center text-white text-xs font-bold">
                      &harr;
                    </div>
                  </div>

                  {/* Hidden Range Input for full touch/mouse control */}
                  <input
                    type="range"
                    min="5"
                    max="95"
                    value={sliderPosition}
                    onChange={(e) => setSliderPosition(Number(e.target.value))}
                    className="absolute inset-0 opacity-0 cursor-ew-resize w-full h-full z-20"
                    aria-label="Comparison slider"
                  />
                </div>
              </div>

              {/* AI Strategic Motive & Sales Counter-Script Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Purple Motive Card */}
                <div className="rounded-xl border border-[#8655F6]/40 bg-[#8655F6]/10 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#C084FC] uppercase tracking-wider">
                      <Sparkles className="h-4 w-4 text-[#8655F6]" />
                      <span>Gemini Strategic Motive Analysis</span>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#8655F6]/20 text-purple-200">
                      MODEL: 2.0 FLASH
                    </span>
                  </div>
                  <p className="text-sm text-neutral-200 leading-relaxed">
                    Linear is curbing organic team adoption on the free tier to
                    accelerate sales-assisted conversions. By restricting free
                    accounts to 3 seats, they are forcing fast-growing seed
                    startups to immediately upgrade to their newly priced
                    $12/seat plan.
                  </p>
                  <div className="pt-2 border-t border-[#8655F6]/20 flex items-center gap-3 text-xs text-purple-300 font-mono">
                    <span>Impact: High Churn Risk for 5-15 user startups</span>
                  </div>
                </div>

                {/* Sales Battlecard Card */}
                <div className="rounded-xl border border-white/10 bg-white/5 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
                      <Flame className="h-4 w-4 text-amber-400" />
                      <span>Sales Objection Counter-Script</span>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-300">
                      ACTIONABLE
                    </span>
                  </div>
                  <p className="text-sm text-neutral-300 leading-relaxed italic">
                    &ldquo;If a prospect mentions evaluating Linear, lead with:
                    &lsquo;Did you notice Linear just raised their seat price by
                    50% and capped their free tier at 3 teammates? Our platform
                    includes unlimited collaborators on our base plan so you
                    never hit surprise billing walls.&rsquo;&rdquo;
                  </p>
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-neutral-400">
                    <span>Shared to #sales-battlecards channel</span>
                    <span className="text-[#C084FC] font-semibold cursor-pointer hover:underline">
                      Copy Script &rarr;
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Competitors Command Center */}
        {activeTab === "dashboard" && (
          <div className="glass-panel-elevated rounded-2xl border border-white/10 overflow-hidden shadow-2xl animate-fade-in">
            <div className="p-5 sm:p-6 border-b border-white/10 bg-black/60 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Monitored Competitor Fleet
                </h3>
                <p className="text-xs text-neutral-400">
                  Continuous headless browser crawls across 4 core domains
                  &bull; 16 active surfaces
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  Crawler Active (Cloudflare Workers)
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-white/5 text-neutral-400 text-xs uppercase font-mono">
                    <th className="py-3 px-6">Competitor Domain</th>
                    <th className="py-3 px-6">Surfaces Tracked</th>
                    <th className="py-3 px-6">Last Crawl</th>
                    <th className="py-3 px-6">Threat Level</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono text-xs">
                  <tr className="hover:bg-white/5 transition-colors">
                    <td className="py-4 px-6 font-sans font-semibold text-white flex items-center gap-2.5">
                      <div className="h-7 w-7 rounded-lg bg-[#8655F6]/20 border border-[#8655F6]/40 flex items-center justify-center text-xs font-bold text-[#C084FC]">
                        S
                      </div>
                      <div>
                        <div>stripe.com</div>
                        <div className="text-[11px] text-neutral-500 font-mono">
                          Stripe Payments
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-neutral-300">
                      <span className="px-2 py-1 rounded bg-white/5 text-[11px] border border-white/10 mr-1">
                        Pricing
                      </span>
                      <span className="px-2 py-1 rounded bg-white/5 text-[11px] border border-white/10 mr-1">
                        Changelog
                      </span>
                      <span className="px-2 py-1 rounded bg-white/5 text-[11px] border border-white/10">
                        Terms
                      </span>
                    </td>
                    <td className="py-4 px-6 text-neutral-400">
                      8 minutes ago
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-500/10 text-red-300 border border-red-500/30 text-[11px] font-bold">
                        CRITICAL 88
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button className="text-[#C084FC] hover:text-white font-sans font-medium text-xs">
                        View 2 Changes &rarr;
                      </button>
                    </td>
                  </tr>

                  <tr className="hover:bg-white/5 transition-colors">
                    <td className="py-4 px-6 font-sans font-semibold text-white flex items-center gap-2.5">
                      <div className="h-7 w-7 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center text-xs font-bold text-white">
                        L
                      </div>
                      <div>
                        <div>linear.app</div>
                        <div className="text-[11px] text-neutral-500 font-mono">
                          Linear Software
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-neutral-300">
                      <span className="px-2 py-1 rounded bg-white/5 text-[11px] border border-white/10 mr-1">
                        Pricing
                      </span>
                      <span className="px-2 py-1 rounded bg-white/5 text-[11px] border border-white/10 mr-1">
                        Security
                      </span>
                      <span className="px-2 py-1 rounded bg-white/5 text-[11px] border border-white/10">
                        Homepage
                      </span>
                    </td>
                    <td className="py-4 px-6 text-neutral-400">
                      14 minutes ago
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#8655F6]/20 text-[#C084FC] border border-[#8655F6]/40 text-[11px] font-bold">
                        HIGH 92
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button className="text-[#C084FC] hover:text-white font-sans font-medium text-xs">
                        View 1 Change &rarr;
                      </button>
                    </td>
                  </tr>

                  <tr className="hover:bg-white/5 transition-colors">
                    <td className="py-4 px-6 font-sans font-semibold text-white flex items-center gap-2.5">
                      <div className="h-7 w-7 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-xs font-bold text-emerald-300">
                        S
                      </div>
                      <div>
                        <div>supabase.com</div>
                        <div className="text-[11px] text-neutral-500 font-mono">
                          Supabase Inc.
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-neutral-300">
                      <span className="px-2 py-1 rounded bg-white/5 text-[11px] border border-white/10 mr-1">
                        Pricing
                      </span>
                      <span className="px-2 py-1 rounded bg-white/5 text-[11px] border border-white/10">
                        Changelog
                      </span>
                    </td>
                    <td className="py-4 px-6 text-neutral-400">
                      41 minutes ago
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30 text-[11px] font-bold">
                        MED 54
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button className="text-[#C084FC] hover:text-white font-sans font-medium text-xs">
                        View 1 Change &rarr;
                      </button>
                    </td>
                  </tr>

                  <tr className="hover:bg-white/5 transition-colors">
                    <td className="py-4 px-6 font-sans font-semibold text-white flex items-center gap-2.5">
                      <div className="h-7 w-7 rounded-lg bg-neutral-800 border border-neutral-700 flex items-center justify-center text-xs font-bold text-neutral-300">
                        P
                      </div>
                      <div>
                        <div>posthog.com</div>
                        <div className="text-[11px] text-neutral-500 font-mono">
                          PostHog Analytics
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-neutral-300">
                      <span className="px-2 py-1 rounded bg-white/5 text-[11px] border border-white/10 mr-1">
                        Pricing
                      </span>
                      <span className="px-2 py-1 rounded bg-white/5 text-[11px] border border-white/10">
                        Docs
                      </span>
                    </td>
                    <td className="py-4 px-6 text-neutral-400">
                      58 minutes ago
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-neutral-700/40 text-neutral-400 border border-neutral-600/40 text-[11px] font-bold">
                        LOW 12
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button className="text-neutral-400 hover:text-white font-sans font-medium text-xs">
                        Up to date
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: Radar Vault Historical Archive */}
        {activeTab === "vault" && (
          <div className="glass-panel-elevated rounded-2xl border border-white/10 overflow-hidden shadow-2xl p-6 sm:p-8 animate-fade-in space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8655F6]/20 border border-[#8655F6]/40 text-xs font-mono text-[#C084FC] mb-2">
                  <History className="h-3.5 w-3.5" />
                  <span>SHARED COLLECTIVE INTELLIGENCE</span>
                </div>
                <h3 className="text-xl font-bold text-white">
                  Radar Vault Instant Backfill
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 mt-1 max-w-xl">
                  When you add a competitor already tracked in Motivecho&apos;s
                  network, you don&apos;t wait for future crawls. You instantly
                  unlock months of historical diffs, captured DOM trees, and
                  pricing pivots.
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold font-mono text-[#C084FC]">
                  100% Retroactive
                </div>
                <div className="text-xs text-neutral-500">
                  Zero cold-start delay
                </div>
              </div>
            </div>

            {/* Timeline Archive Demo */}
            <div className="space-y-4">
              <div className="text-xs font-mono text-neutral-400 uppercase tracking-wider">
                Historical Snapshot Timeline &bull; stripe.com/pricing
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-[#8655F6]/15 border border-[#8655F6]/50 space-y-2">
                  <div className="text-xs font-bold text-[#C084FC]">
                    CURRENT VERSION
                  </div>
                  <div className="text-sm font-semibold text-white">
                    Mandatory Floor ($29/mo)
                  </div>
                  <div className="text-[11px] text-neutral-400 font-mono">
                    Today &bull; Verified
                  </div>
                  <span className="inline-block px-2 py-0.5 rounded bg-[#8655F6]/30 text-purple-200 text-[10px] font-bold">
                    ACTIVE THREAT
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <div className="text-xs font-bold text-neutral-400">
                    SNAPSHOT #18
                  </div>
                  <div className="text-sm font-semibold text-white">
                    Pay-as-you-go terms
                  </div>
                  <div className="text-[11px] text-neutral-400 font-mono">
                    1 month ago
                  </div>
                  <span className="inline-block px-2 py-0.5 rounded bg-white/10 text-neutral-300 text-[10px] font-bold">
                    ARCHIVED
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <div className="text-xs font-bold text-neutral-400">
                    SNAPSHOT #12
                  </div>
                  <div className="text-sm font-semibold text-white">
                    Radar fraud 5¢ fee added
                  </div>
                  <div className="text-[11px] text-neutral-400 font-mono">
                    3 months ago
                  </div>
                  <span className="inline-block px-2 py-0.5 rounded bg-white/10 text-neutral-300 text-[10px] font-bold">
                    ARCHIVED
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <div className="text-xs font-bold text-neutral-400">
                    SNAPSHOT #01
                  </div>
                  <div className="text-sm font-semibold text-white">
                    Original flat 2.9% rate
                  </div>
                  <div className="text-[11px] text-neutral-400 font-mono">
                    6 months ago
                  </div>
                  <span className="inline-block px-2 py-0.5 rounded bg-white/10 text-neutral-300 text-[10px] font-bold">
                    RADAR SEED
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
