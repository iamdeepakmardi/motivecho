"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ArrowRight } from "lucide-react";

export function DubPricing() {
  const [annual, setAnnual] = useState<boolean>(true);

  const tiers = [
    {
      name: "Scout",
      description: "For founders and solo operators who need to stay one step ahead of key rivals.",
      monthlyPrice: 0,
      annualPrice: 0,
      period: "forever",
      cta: "Start for free",
      ctaLink: "/signup",
      popular: false,
      features: [
        "Track up to 2 competitor domains",
        "Daily automated snapshot crawl",
        "Visual before & after diff inspector",
        "Email alerts on any detected change",
        "7-day change history",
      ],
    },
    {
      name: "Pro",
      description: "For sales leaders and SaaS teams who need battlecards before every demo.",
      monthlyPrice: 49,
      annualPrice: 39,
      period: "per month",
      cta: "Start 14-day free trial",
      ctaLink: "/signup?plan=pro",
      popular: true,
      features: [
        "Track up to 10 competitor domains",
        "Hourly automated crawl (not daily)",
        "AI Motive Analysis — understand why they changed",
        "Ready-to-paste sales counter-scripts & battlecards",
        "Instant Slack notifications to any channel",
        "Unlimited change history & search",
        "Auto-categorized by Pricing, Product, or Messaging",
      ],
    },
    {
      name: "Revenue",
      description: "For revenue organizations that need multi-seat access, CRM sync, and custom alerting.",
      monthlyPrice: 199,
      annualPrice: 159,
      period: "per month",
      cta: "Contact sales",
      ctaLink: "mailto:contact@pruninglabs.com",
      popular: false,
      features: [
        "Track up to 50+ competitor domains",
        "Sub-minute change detection SLA",
        "Priority crawl capacity — never queued",
        "CRM & webhook integrations (Salesforce, HubSpot)",
        "Role-based access & unlimited seats",
        "Dedicated Slack channel with our engineering team",
      ],
    },
  ];

  return (
    <section id="pricing" className="border-t border-neutral-200/80 bg-neutral-50/50 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center mb-14">
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl">
            Simple, transparent pricing
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg">
            Start free. Upgrade when stealth competitor moves start costing you deals.
          </p>

          {/* Billing Cycle Toggle */}
          <div className="mt-8 flex items-center justify-center gap-3">
            <span
              className={`text-sm font-medium ${
                !annual ? "text-neutral-900 font-semibold" : "text-neutral-500"
              }`}
            >
              Monthly billing
            </span>

            <button
              type="button"
              onClick={() => setAnnual(!annual)}
              className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent bg-neutral-900 transition-colors duration-200 ease-in-out focus:outline-none"
              role="switch"
              aria-checked={annual}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  annual ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>

            <span
              className={`flex items-center gap-1.5 text-sm font-medium ${
                annual ? "text-neutral-900 font-semibold" : "text-neutral-500"
              }`}
            >
              <span>Annual billing</span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                Save 20%
              </span>
            </span>
          </div>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {tiers.map((tier) => {
            const price = annual ? tier.annualPrice : tier.monthlyPrice;
            return (
              <div
                key={tier.name}
                className={`relative rounded-2xl border p-7 sm:p-9 flex flex-col justify-between transition-all ${
                  tier.popular
                    ? "border-neutral-900 bg-white shadow-xl ring-1 ring-neutral-900"
                    : "border-neutral-200 bg-white shadow-xs hover:shadow-md"
                }`}
              >
                {tier.popular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-neutral-900 px-3 py-0.5 text-xs font-semibold text-white uppercase tracking-wider">
                    Most Popular
                  </div>
                )}

                <div>
                  <h3 className="text-xl font-semibold text-neutral-900">
                    {tier.name}
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500 leading-relaxed">
                    {tier.description}
                  </p>

                  <div className="mt-6 flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold tracking-tight text-neutral-900">
                      ${price}
                    </span>
                    <span className="text-xs text-neutral-500">
                      {tier.period === "forever" ? "forever" : "/ month"}
                    </span>
                  </div>

                  <div className="mt-6 space-y-3 border-t border-neutral-100 pt-6">
                    <span className="text-xs font-semibold uppercase tracking-wider text-neutral-900">
                      What is included:
                    </span>
                    <ul className="space-y-2.5">
                      {tier.features.map((feature, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-xs text-neutral-700">
                          <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-neutral-100">
                  <Link
                    href={tier.ctaLink}
                    className={`w-full inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
                      tier.popular
                        ? "border border-black bg-black text-white hover:bg-neutral-800 shadow-sm hover:ring-4 hover:ring-neutral-200"
                        : "border border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400 hover:bg-neutral-50"
                    }`}
                  >
                    <span>{tier.cta}</span>
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
