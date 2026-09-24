import Link from "next/link";
import { Check, ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import {
  MAX_COMPETITORS_PER_ACCOUNT,
  MAX_SURFACES_PER_COMPETITOR,
} from "@/lib/constants/quotas";

export function Pricing() {
  return (
    <section
      id="pricing"
      className="border-t border-neutral-200/80 bg-white py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-xs font-mono font-semibold text-neutral-700 mb-3 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>TRANSPARENT PRICING</span>
          </div>
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl">
            One powerful plan. Zero hidden fees.
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg">
            Complete competitive intelligence pipeline with hourly autonomous
            crawling and instant sales battlecards.
          </p>
        </div>

        <div className="max-w-xl mx-auto">
          <div className="relative rounded-3xl p-8 sm:p-10 border-2 border-neutral-900 bg-white shadow-2xl ring-1 ring-neutral-900/10 flex flex-col justify-between">
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-neutral-900 px-4 py-1 text-xs font-bold text-white uppercase tracking-wider shadow-sm flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-purple-400" />
              <span>Full Intelligence Suite</span>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-2xl font-bold text-neutral-900">
                  Pro Intelligence
                </h3>
                <span className="text-xs font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-1 rounded-full">
                  Autonomous Pipeline
                </span>
              </div>
              <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                Autonomous motive decoding, hourly headless captures, and
                objection counter-scripts for product & sales teams.
              </p>

              <div className="mt-6 flex items-baseline gap-1.5">
                <span className="font-display text-5xl font-extrabold text-neutral-900">
                  $39
                </span>
                <span className="text-sm font-medium text-neutral-500">
                  /month
                </span>
              </div>

              <div className="mt-8 space-y-3">
                <p className="text-xs font-semibold text-neutral-900 uppercase tracking-wider">
                  Everything included:
                </p>
                <ul className="space-y-3">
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
                      className="flex items-start gap-2.5 text-sm text-neutral-700"
                    >
                      <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-neutral-100 space-y-3">
              <Link
                href="/signup"
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-black text-white px-6 py-3.5 text-sm font-semibold shadow-md transition-all hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 cursor-pointer"
              >
                <span>Start Tracking Competitors</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <div className="flex items-center justify-center gap-2 text-xs text-neutral-500">
                <ShieldCheck className="h-3.5 w-3.5 text-neutral-400" />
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
