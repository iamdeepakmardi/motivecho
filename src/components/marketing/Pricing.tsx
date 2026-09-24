"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import {
  MAX_COMPETITORS_PER_ACCOUNT,
  MAX_SURFACES_PER_COMPETITOR,
} from "@/lib/constants/quotas";

export function Pricing() {
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");

  const monthlyPrice = 42;
  const yearlyTotal = 510;
  const yearlyPerMonth = Math.round(yearlyTotal / 12); // $42.50 → $43

  return (
    <section
      id="pricing"
      className="py-24 sm:py-32 relative overflow-hidden bg-[#09090B]"
    >
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-[#8655F6]/10 rounded-full blur-[140px] pointer-events-none" />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 relative z-10">
        <div className="mx-auto max-w-2xl text-center mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-mono font-semibold text-[#C084FC] mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8655F6]" />
            <span>TRANSPARENT PRICING</span>
          </div>
          <h2 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
            One powerful plan.{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8655F6] via-[#C084FC] to-[#8655F6]">
              Zero hidden fees.
            </span>
          </h2>
          <p className="mt-4 text-base sm:text-lg text-neutral-400 leading-relaxed">
            Continuous competitive intelligence pipeline with hourly autonomous
            crawling, Gemini strategic analysis, and instant sales battlecards.
          </p>

          {/* Billing Toggle */}
          <div className="mt-8 inline-flex items-center rounded-full bg-white/5 border border-white/10 p-1">
            <button
              onClick={() => setBilling("monthly")}
              className={`relative px-5 py-2 text-sm font-semibold rounded-full transition-all duration-200 cursor-pointer ${
                billing === "monthly"
                  ? "bg-[#8655F6] text-white shadow-[0_0_20px_rgba(134,85,246,0.4)]"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBilling("yearly")}
              className={`relative px-5 py-2 text-sm font-semibold rounded-full transition-all duration-200 flex items-center gap-2 cursor-pointer ${
                billing === "yearly"
                  ? "bg-[#8655F6] text-white shadow-[0_0_20px_rgba(134,85,246,0.4)]"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Yearly
              <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-emerald-500/30">
                SAVE 15%
              </span>
            </button>
          </div>
        </div>

        <div className="max-w-xl mx-auto">
          {/* Card with purple glowing border */}
          <div className="relative rounded-3xl p-8 sm:p-10 border border-[#8655F6]/50 bg-gradient-to-b from-[#18181B] to-[#09090B] shadow-[0_0_50px_rgba(134,85,246,0.18)] flex flex-col justify-between">
            {/* Top Badge */}
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-[#8655F6] px-4 py-1 text-xs font-bold text-white uppercase tracking-wider shadow-[0_0_15px_rgba(134,85,246,0.6)] flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-white" />
              <span>Full Intelligence Suite</span>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-2xl font-bold text-white">
                  Pro Intelligence
                </h3>
                <span className="text-xs font-mono font-semibold text-[#C084FC] bg-[#8655F6]/20 border border-[#8655F6]/40 px-3 py-1 rounded-full">
                  Autonomous Pipeline
                </span>
              </div>
              <p className="mt-2 text-sm text-neutral-400 leading-relaxed">
                Autonomous motive decoding, hourly headless captures, and
                objection counter-scripts for product & sales teams.
              </p>

              <div className="mt-6 flex items-baseline gap-2">
                {billing === "monthly" ? (
                  <>
                    <span className="font-heading text-5xl sm:text-6xl font-extrabold text-white">
                      ${monthlyPrice}
                    </span>
                    <span className="text-sm font-medium text-neutral-400">
                      /month
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-heading text-5xl sm:text-6xl font-extrabold text-white">
                      ${yearlyTotal}
                    </span>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-neutral-400">
                        /year
                      </span>
                      <span className="text-xs text-emerald-400 font-semibold">
                        ${yearlyPerMonth}/mo — 2 months free
                      </span>
                    </div>
                  </>
                )}
              </div>

              {billing === "yearly" && (
                <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-full px-3 py-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  You save $90/year vs. monthly billing
                </div>
              )}

              <div className="mt-8 space-y-4">
                <p className="text-xs font-mono font-semibold text-neutral-300 uppercase tracking-wider">
                  Everything included:
                </p>
                <ul className="space-y-3.5">
                  {[
                    `Track up to ${MAX_COMPETITORS_PER_ACCOUNT} competitors simultaneously`,
                    `Up to ${MAX_SURFACES_PER_COMPETITOR} active monitored surfaces per competitor`,
                    "Hourly high-frequency automated browser crawls",
                    "Deterministic pricing & changelog priority budgeting",
                    "Noise-suppression visual and HTML diff filters",
                    "Google Gemini strategic motive analysis",
                    "Instant sales objection handling battlecards",
                    "Slack, Discord & outgoing webhook dispatch",
                    "Complete historical snapshot archive in Radar Vault",
                  ].map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-3 text-sm text-neutral-300"
                    >
                      <Check className="h-4 w-4 text-[#8655F6] shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-white/10 space-y-3">
              <Link
                href={`/signup?billing=${billing}`}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#8655F6] text-white px-6 py-4 text-base font-bold shadow-[0_0_30px_rgba(134,85,246,0.35)] transition-all hover:bg-[#7C3AED] hover:shadow-[0_0_40px_rgba(134,85,246,0.5)] cursor-pointer"
              >
                <span>Start Tracking Competitors</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <div className="flex items-center justify-center gap-2 text-xs text-neutral-400 pt-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#8655F6]" />
                <span>
                  Cancel anytime &bull; Instant activation &bull; Dedicated
                  support
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
