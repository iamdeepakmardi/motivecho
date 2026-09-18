import Link from "next/link";
import { Check, ArrowRight } from "lucide-react";

export function Pricing() {
  const tiers = [
    {
      name: "Scout",
      price: "$0",
      cadence: "forever free",
      description: "Essential competitor tracking for indie founders and small teams.",
      features: [
        "Track up to 2 competitors",
        "Automated daily crawl frequency",
        "Pricing, changelog & homepage monitoring",
        "Noise-suppression diff filter",
        "30-day snapshot history",
        "Email change notifications",
      ],
      ctaText: "Start Free",
      ctaHref: "/signup",
      popular: false,
    },
    {
      name: "Pro Intelligence",
      price: "$39",
      cadence: "per month",
      description: "Autonomous motive analysis and instant sales battlecards for growing teams.",
      features: [
        "Track up to 25 competitors",
        "Hourly high-frequency crawls",
        "Google Gemini 2.0 motive analysis",
        "Sales battlecard objection counter-scripts",
        "Slack & Discord webhook alerts",
        "Unlimited historical snapshot vault",
        "Instant backfill from global Radar Vault",
        "Priority browser rendering queue",
      ],
      ctaText: "Upgrade to Pro",
      ctaHref: "/signup",
      popular: true,
    },
  ];

  return (
    <section id="pricing" className="border-t border-neutral-200/80 bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-xs font-mono font-semibold text-neutral-700 mb-3 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>TRANSPARENT PRICING</span>
          </div>
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl">
            Predictable pricing. Zero hidden fees.
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg">
            Start free with two competitors. Upgrade when you need hourly crawls and AI sales counter-scripts.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`relative rounded-2xl p-8 sm:p-9 flex flex-col justify-between transition-all ${
                tier.popular
                  ? "border-2 border-neutral-900 bg-white shadow-xl ring-1 ring-neutral-900/10"
                  : "border border-neutral-200/80 bg-white shadow-xs hover:shadow-md"
              }`}
            >
              {tier.popular && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-neutral-900 px-3.5 py-0.5 text-[11px] font-bold text-white uppercase tracking-wider shadow-sm">
                  Most Popular
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-neutral-900">{tier.name}</h3>
                </div>
                <p className="mt-2 text-xs sm:text-sm text-neutral-600">{tier.description}</p>

                <div className="mt-6 flex items-baseline gap-1">
                  <span className="font-display text-4xl font-extrabold text-neutral-900">
                    {tier.price}
                  </span>
                  <span className="text-xs font-medium text-neutral-500">/{tier.cadence}</span>
                </div>

                <div className="mt-8 space-y-3">
                  <p className="text-xs font-semibold text-neutral-900 uppercase tracking-wider">
                    Included features:
                  </p>
                  <ul className="space-y-2.5">
                    {tier.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-700">
                        <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-neutral-100">
                <Link
                  href={tier.ctaHref}
                  className={`w-full flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold shadow-sm transition-all ${
                    tier.popular
                      ? "bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200"
                      : "border border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400 hover:ring-4 hover:ring-neutral-100"
                  }`}
                >
                  <span>{tier.ctaText}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
