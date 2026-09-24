"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0); // First open by default

  const faqs = [
    {
      q: "How is this different from just checking competitor sites manually?",
      a: "Manual checking is slow, inconsistent, and blindsided by timing. Teams only notice a competitor's pricing hike or feature deprecation weeks after it happens — usually when a prospective customer brings it up on a live demo call. Motivecho crawls hourly, filters out 97% of DOM noise, decodes the strategic intent, and arms your team with counter-scripts before your competitors even finish their rollout.",
    },
    {
      q: "What if a competitor blocks bots or uses Cloudflare?",
      a: "Our crawler runs in isolated Cloudflare Workers with Puppeteer and headless browser rendering. It emulates realistic user agents, viewport settling, and stealth webdriver scripts to reliably render complex single-page apps (SPAs), Cloudflare Turnstile barriers, and modern React interfaces without getting blocked.",
    },
    {
      q: "What is Instant Vault Backfill?",
      a: "When you add a competitor that is already being monitored in our collective radar network, you don't start from zero. You immediately unlock months of historical visual snapshots, normalized DOM trees, and verified pricing pivots from our shared Radar Vault in under 60 seconds.",
    },
    {
      q: "Can I receive alerts in Slack or Discord?",
      a: "Yes. In your settings, simply paste your incoming Slack or Discord webhook URL. High-impact updates and sales battlecards will be posted directly to your team channel with severity badges and direct counter-scripts.",
    },
    {
      q: "Can I cancel or change my plan anytime?",
      a: "Yes. All subscriptions are processed securely through Dodo Payments. You can cancel with one click directly in your billing portal at any time. You will retain full Pro access until the end of your billing cycle with zero lock-in.",
    },
  ];

  return (
    <section
      id="faq"
      className="py-24 sm:py-32 relative overflow-hidden bg-[#09090B]"
    >
      <div className="mx-auto max-w-4xl px-4 sm:px-6 relative z-10">
        <div className="text-center mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-mono font-semibold text-[#C084FC] mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8655F6]" />
            <span>FREQUENTLY ASKED QUESTIONS</span>
          </div>
          <h2 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
            Everything you need{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8655F6] via-[#C084FC] to-[#8655F6]">
              to know.
            </span>
          </h2>
          <p className="mt-4 text-base sm:text-lg text-neutral-400">
            Clear answers about continuous competitor surveillance, stealth
            crawling, and billing.
          </p>
        </div>

        {/* Interactive Accordion */}
        <div className="space-y-4">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={faq.q}
                className="spotlight-card rounded-2xl border border-white/10 overflow-hidden transition-all duration-200"
              >
                <button
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between p-6 text-left cursor-pointer focus:outline-none"
                  aria-expanded={isOpen}
                >
                  <h3 className="text-base sm:text-lg font-semibold text-white pr-4">
                    {faq.q}
                  </h3>
                  <div
                    className={`h-8 w-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center shrink-0 transition-transform duration-300 ${
                      isOpen
                        ? "rotate-180 bg-[#8655F6]/20 border-[#8655F6]/40 text-[#C084FC]"
                        : "text-neutral-400"
                    }`}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-6 pb-6 pt-1 text-sm text-neutral-300 leading-relaxed border-t border-white/5">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
