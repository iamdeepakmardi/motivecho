"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface FAQItem {
  question: string;
  answer: string;
}

export function DubFAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs: FAQItem[] = [
    {
      question: "How is this different from Visualping or a basic website monitor?",
      answer:
        "Basic monitors alert you that pixels changed — flooding your inbox with cookie banners and rotating image carousels. Motivecho ignores cosmetic noise and focuses only on commercial mutations: pricing tier changes, compliance page edits, ICP repositioning. Then it decodes the business intent behind each change and generates a sales counter-script. No other tool does this.",
    },
    {
      question: "Will I get spammed with false alerts every time a competitor changes a hero image?",
      answer:
        "No. Motivecho's change classifier filters out cosmetic, non-commercial updates. You only get alerted when there's a meaningful commercial shift — a price drop, a feature gated behind enterprise, a messaging pivot. Most customers on daily crawls receive 2–3 high-signal alerts per week per competitor.",
    },
    {
      question: "How do the sales battlecards actually work?",
      answer:
        "Whenever a competitor updates pricing, deprecates a plan, or ships a new capability, Motivecho immediately generates an objection-handling counter-script. Your sales reps can copy it directly into discovery calls or quote negotiations to defend pricing and highlight your competitive advantage — without doing any manual research.",
    },
    {
      question: "How does Motivecho capture pages without getting blocked?",
      answer:
        "Motivecho uses proprietary multi-region rendering with human-fidelity browser emulation. It reliably renders dynamic single-page apps, JavaScript-heavy pricing calculators, and authenticated portals without triggering bot defenses or disrupting target sites.",
    },
    {
      question: "Can alerts go directly into our Slack workspace?",
      answer:
        "Yes. Native Slack integration is included. Point alerts at #competitive-intel or #sales-enablement, and every notification includes a one-click link to inspect the visual diff and copy the counter-script.",
    },
    {
      question: "Can I cancel or switch plans at any time?",
      answer:
        "Yes. No long-term contracts. Upgrade, downgrade, or cancel any time from your billing settings with prorated adjustments.",
    },
  ];

  return (
    <section className="py-24 sm:py-32 bg-white border-t border-neutral-200/80">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center mb-14">
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl">
            Frequently asked questions
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg">
            Real answers. No fluff.
          </p>
        </div>

        <div className="divide-y divide-neutral-200 border-y border-neutral-200">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={index} className="py-5">
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="flex w-full items-center justify-between text-left focus:outline-none group cursor-pointer"
                >
                  <span className="text-base font-medium text-neutral-900 group-hover:text-neutral-600 transition-colors">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-neutral-400 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-neutral-900" : ""
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="mt-3 text-sm text-neutral-600 leading-relaxed pr-8">
                    {faq.answer}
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
