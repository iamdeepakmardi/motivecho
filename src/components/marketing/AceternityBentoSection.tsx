"use client";

import React, { useState } from "react";
import {
  Radar,
  Flame,
  ShieldCheck,
  History,
  Send,
  SlidersHorizontal,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Copy,
  Building2,
  FileSpreadsheet,
  Lock,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import Link from "next/link";

export function AceternityBentoSection() {
  const [copied, setCopied] = useState(false);
  const [selectedHistoryIndex, setSelectedHistoryIndex] = useState(2);

  const historyMilestones = [
    {
      quarter: "Q1",
      date: "Jan 15",
      headline: "Developer Utility ($19/mo)",
      badge: "BASE TIER",
      summary:
        "Low-touch self-serve model with unlimited public project seats.",
    },
    {
      quarter: "Q2",
      date: "May 20",
      headline: "Team Packaging ($39/mo)",
      badge: "PRICE HIKE",
      summary: "Introduced seat limits; enforced 5-member cap on entry plan.",
    },
    {
      quarter: "Today",
      date: "Detected Shift",
      headline: "Enterprise Shift ($99/mo)",
      badge: "SAML PAYWALLED",
      summary:
        "SAML SSO, SCIM, and audit logs moved to unpriced enterprise tier.",
    },
  ];

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section
      id="features"
      className="py-24 sm:py-32 bg-white border-t border-neutral-200/80"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Section Header */}
        <div className="mx-auto max-w-2xl text-center mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 text-xs font-mono font-semibold text-neutral-800 mb-3 border border-neutral-200">
            <Zap className="h-3.5 w-3.5 text-amber-600" />
            <span>BUILT FOR B2B REVENUE &amp; STRATEGY LEADERS</span>
          </div>
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl sm:leading-tight">
            An entire competitive intelligence squad on autopilot
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg">
            Motivecho automates the full loop from continuous market
            surveillance to executive intent decoding and sales objection
            battlecards.
          </p>
        </div>

        {/* 6-Card Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {/* Card 1 (Span 2): Continuous Revenue Defense Radar */}
          <div className="md:col-span-2 rounded-2xl border border-neutral-200/90 bg-gradient-to-b from-white to-neutral-50/50 p-6 sm:p-8 flex flex-col justify-between shadow-xs hover:shadow-md transition-all group">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-neutral-900">
                  <div className="h-7 w-7 rounded-lg bg-neutral-900 text-white flex items-center justify-center">
                    <Radar className="h-4 w-4 text-emerald-400" />
                  </div>
                  <span className="uppercase tracking-wide">
                    Continuous Revenue Defense Radar
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-mono font-semibold">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>24/7 SURVEILLANCE ACTIVE</span>
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900">
                Never get surprised on a sales call again
              </h3>
              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed max-w-xl">
                Continuous autonomous monitoring across all competitor
                touchpoints—pricing matrices, packaging limits, enterprise
                gating, and stealth feature drops—alerting your leadership the
                moment a move is executed.
              </p>
            </div>

            {/* Simulated Live Radar Telemetry Stream */}
            <div className="mt-6 rounded-xl border border-neutral-200 bg-white p-4 space-y-2.5 shadow-2xs">
              <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500 border-b border-neutral-100 pb-2">
                <span>DETECTED MARKET MOVEMENTS</span>
                <span>REAL-TIME STATUS</span>
              </div>

              {/* Event 1 */}
              <div className="flex items-center justify-between p-2 rounded-lg bg-neutral-50 border border-neutral-100 text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-red-500 shrink-0" />
                  <span className="font-semibold text-neutral-900">
                    ScaleDB
                  </span>
                  <span className="text-neutral-500 text-[11px]">
                    dropped Pro tier by 40%
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-semibold">
                    HIGH THREAT
                  </span>
                  <span className="text-emerald-700 font-semibold hidden sm:inline">
                    Battlecard Ready
                  </span>
                </div>
              </div>

              {/* Event 2 */}
              <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-neutral-200 text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                  <span className="font-semibold text-neutral-900">
                    VeloceHQ
                  </span>
                  <span className="text-neutral-500 text-[11px]">
                    repositioned hero to &quot;Autonomous AI Reps&quot;
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                    POSITIONING
                  </span>
                  <span className="text-neutral-600 hidden sm:inline">
                    Talk Track Synced
                  </span>
                </div>
              </div>

              {/* Event 3 */}
              <div className="flex items-center justify-between p-2 rounded-lg bg-neutral-50 border border-neutral-100 text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-blue-500 shrink-0" />
                  <span className="font-semibold text-neutral-900">
                    SupportFlow
                  </span>
                  <span className="text-neutral-500 text-[11px]">
                    launched native WhatsApp integration
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                    PRODUCT DROP
                  </span>
                  <span className="text-neutral-600 hidden sm:inline">
                    Product Brief Dispatched
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2 (Span 1): Turnkey Sales Battlecards */}
          <div className="rounded-2xl border border-neutral-200/90 bg-gradient-to-b from-amber-50/30 via-white to-white p-6 sm:p-7 flex flex-col justify-between shadow-xs hover:shadow-md transition-all">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="h-7 w-7 rounded-lg bg-amber-100 text-amber-900 flex items-center justify-center">
                  <Flame className="h-4 w-4 text-amber-700" />
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                  SDR &amp; AE READY
                </span>
              </div>
              <h3 className="text-lg font-bold text-neutral-900">
                Turnkey Sales Battlecards
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Arm your account executives with objection talk tracks,
                competitor trap questions, and landmines before their next sales
                demonstration.
              </p>
            </div>

            {/* Battlecard Script Preview Box */}
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-amber-950 font-mono">
                  TRAP QUESTION FOR PROSPECTS
                </span>
                <button
                  onClick={() =>
                    handleCopy(
                      "When the prospect mentions ScaleDB is $29, ask: 'Did they mention that SAML SSO and audit logs were quietly moved to their unpriced Enterprise tier?'",
                    )
                  }
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-neutral-800 hover:text-black bg-white px-1.5 py-0.5 rounded border border-amber-300"
                >
                  <Copy className="h-2.5 w-2.5" />
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <p className="text-xs text-neutral-800 font-mono leading-relaxed bg-white p-2.5 rounded-lg border border-amber-200/80">
                &ldquo;When the prospect mentions ScaleDB is $29, ask: Did they
                mention that SAML SSO was quietly moved to their unpriced
                Enterprise tier?&rdquo;
              </p>
              <div className="text-[10px] font-medium text-amber-900">
                Ready to paste into any notes or Slack message.
              </div>
            </div>
          </div>

          {/* Card 3 (Span 1): Executive Motive Intelligence */}
          <div className="rounded-2xl border border-neutral-200/90 bg-gradient-to-b from-purple-50/30 via-white to-white p-6 sm:p-7 flex flex-col justify-between shadow-xs hover:shadow-md transition-all">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="h-7 w-7 rounded-lg bg-purple-100 text-purple-900 flex items-center justify-center">
                  <Sparkles className="h-4 w-4 text-purple-700" />
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-bold">
                  EXECUTIVE REASONING
                </span>
              </div>
              <h3 className="text-lg font-bold text-neutral-900">
                Strategic Motive Decoding
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Move beyond raw pixel diffs. We decode competitor psychology:
                Are they burning runway, retreating upmarket, or feeling margin
                pressure?
              </p>
            </div>

            {/* Motive Synthesis Preview */}
            <div className="mt-5 rounded-xl border border-purple-200 bg-purple-50/50 p-3.5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-[11px] font-semibold text-purple-900">
                <span className="font-mono">COMMERCIAL MOTIVE ANALYSIS</span>
                <span className="text-[10px] text-purple-700 font-mono">
                  Confidence: 98.4%
                </span>
              </div>
              <p className="text-xs text-purple-950 font-serif italic leading-relaxed bg-white p-2.5 rounded-lg border border-purple-200">
                &ldquo;Rival is repositioning from developer utility to
                enterprise governance to justify a series B valuation
                round.&rdquo;
              </p>
              <div className="flex items-center gap-1.5 text-[11px] text-purple-800 font-medium">
                <CheckCircle2 className="h-3 w-3 text-purple-600" />
                <span>Commercial vulnerability identified</span>
              </div>
            </div>
          </div>

          {/* Card 4 (Span 1): Commercial Noise-Cancelling Filter */}
          <div className="rounded-2xl border border-neutral-200/90 bg-gradient-to-b from-emerald-50/30 via-white to-white p-6 sm:p-7 flex flex-col justify-between shadow-xs hover:shadow-md transition-all">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="h-7 w-7 rounded-lg bg-emerald-100 text-emerald-900 flex items-center justify-center">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                  ZERO FALSE ALARMS
                </span>
              </div>
              <h3 className="text-lg font-bold text-neutral-900">
                Anti-Noise Commercial Filter
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Proprietary noise-filtering automatically discards dynamic
                session tokens, cookie banners, rotating carousels, and
                fluctuating copyright dates.
              </p>
            </div>

            {/* Noise Suppression Visualizer */}
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-2 shadow-2xs">
              <div className="text-[10px] font-mono font-bold text-emerald-900 uppercase">
                NOISE SUPPRESSION: ACTIVE
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center gap-2 text-neutral-400 line-through">
                  <span className="text-red-500 font-mono font-bold">✕</span>
                  <span>CSRF token &amp; nonce change</span>
                </div>
                <div className="flex items-center gap-2 text-neutral-400 line-through">
                  <span className="text-red-500 font-mono font-bold">✕</span>
                  <span>Copyright &copy; 2026 update</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-800 font-semibold pt-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Confirmed: $49 &rarr; $29 pricing drop</span>
                </div>
              </div>
              <div className="text-[10px] text-emerald-700 font-mono font-medium pt-1">
                99.8% false-alarm suppression
              </div>
            </div>
          </div>

          {/* Card 5 (Span 2): 365-Day Competitive Evolution Ledger */}
          <div className="md:col-span-2 rounded-2xl border border-neutral-200/90 bg-gradient-to-b from-white to-neutral-50/50 p-6 sm:p-8 flex flex-col justify-between shadow-xs hover:shadow-md transition-all">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-neutral-900">
                  <div className="h-7 w-7 rounded-lg bg-neutral-900 text-white flex items-center justify-center">
                    <History className="h-4 w-4 text-amber-400" />
                  </div>
                  <span className="uppercase tracking-wide">
                    365-Day Competitive Evolution Ledger
                  </span>
                </div>
                <span className="text-neutral-400 font-mono text-[11px]">
                  FULL AUDIT ARCHIVE
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900">
                Audit every pricing experiment and positioning shift over 12
                months
              </h3>
              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed max-w-xl">
                Time-travel back through any competitor&apos;s history. See how
                their packaging evolved, when they raised entry prices, and how
                their value proposition transformed.
              </p>
            </div>

            {/* Interactive Timeline Scrub Bar */}
            <div className="mt-6 rounded-xl border border-neutral-200 bg-white p-4 space-y-4 shadow-2xs">
              <div className="grid grid-cols-3 gap-2">
                {historyMilestones.map((m, idx) => {
                  const isSelected = selectedHistoryIndex === idx;
                  return (
                    <button
                      key={m.quarter}
                      onClick={() => setSelectedHistoryIndex(idx)}
                      className={`p-3 rounded-lg border text-left transition-all ${
                        isSelected
                          ? "bg-neutral-900 text-white border-neutral-900 shadow-sm"
                          : "bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase">
                          {m.quarter} · {m.date}
                        </span>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                            isSelected
                              ? "bg-neutral-800 text-amber-300"
                              : "bg-neutral-200 text-neutral-700"
                          }`}
                        >
                          {m.badge}
                        </span>
                      </div>
                      <div className="text-xs font-bold mt-1 truncate">
                        {m.headline}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200/80 text-xs text-neutral-700 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-neutral-900 block">
                    {historyMilestones[selectedHistoryIndex].headline}
                  </span>
                  <span className="text-neutral-500 text-[11px]">
                    {historyMilestones[selectedHistoryIndex].summary}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-emerald-700 font-semibold shrink-0 ml-4">
                  Verified Snapshot
                </span>
              </div>
            </div>
          </div>

          {/* Card 6 (Span 3): Real-Time Omnichannel Alerting */}
          <div className="md:col-span-3 rounded-2xl border border-neutral-200/90 bg-gradient-to-r from-neutral-900 via-neutral-950 to-neutral-900 text-white p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-md">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 text-emerald-400 font-mono text-xs font-semibold border border-white/10">
                <Send className="h-3.5 w-3.5" />
                <span>INSTANT OMNICHANNEL DISPATCH (&lt; 60s)</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Intelligence piped directly into your team&apos;s daily workflow
              </h3>
              <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
                Connect Motivecho straight to Slack and custom Webhooks. Sales
                reps receive immediate talking points before customer calls.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 w-full sm:w-auto">
              <div className="flex items-center justify-center gap-3 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-neutral-300">
                <span>#sales-enablement</span>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>#executive-briefs</span>
              </div>
              <Link
                href="/signup"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-2.5 text-xs sm:text-sm font-semibold text-neutral-950 hover:bg-neutral-100 transition-all shadow-sm"
              >
                <span>Deploy Radar Free</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
