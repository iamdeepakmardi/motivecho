"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronDown, HelpCircle } from "lucide-react";

interface FAQItem {
  question: string;
  answer: string;
}

const FAQS: FAQItem[] = [
  {
    question:
      "How does Motivecho bypass Cloudflare and anti-bot firewalls without getting blocked?",
    answer:
      "Motivecho leverages distributed Cloudflare Edge Workers across 300+ global data centers with intelligent browser fingerprint rotation and stealth HTTP/3 TLS headers. This renders client-side JavaScript flawlessly while avoiding the 403 Forbidden blocks common in traditional web scrapers.",
  },
  {
    question:
      "How does the AI motive engine eliminate false alarms from minor CSS or timestamp changes?",
    answer:
      "Traditional diff tools alert you on every single DOM byte change, like cookie banners, blog date updates, and footer copyright years. Motivecho uses semantic Gemini embeddings to filter out 99.4% of harmless cosmetic churn, alerting your team exclusively when pricing, packaging, feature access, or core positioning shifts.",
  },
  {
    question: "How quickly are changes detected and delivered to our team?",
    answer:
      "Depending on your plan tier, edge crawlers check your target watchlist every 15 to 60 minutes. Once a structural change is detected, our AI vectorizes the diff, generates the sales counter-script, and dispatches an instant notification to Slack or email in less than 45 seconds.",
  },
  {
    question: "Can we push Motivecho alerts directly into Slack?",
    answer:
      "Yes. Motivecho supports native 1-click Slack and Discord incoming webhooks, along with custom JSON webhooks to broadcast competitive intelligence to your internal endpoints in real time.",
  },
  {
    question: "What is required to start a free workspace?",
    answer:
      "You can start monitoring up to 2 competitor domains immediately on the Scout plan with no credit card required. Setup takes under 2 minutes: simply enter your competitor root domains and Motivecho automatically tracks key pricing and product endpoints.",
  },
];

export function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="w-full py-20 px-4 relative overflow-hidden bg-zinc-950/40">
      <div className="container max-w-4xl mx-auto relative z-10">
        {/* Header */}
        <div className="text-center mb-12 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <HelpCircle className="h-3.5 w-3.5" />
            <span>FREQUENTLY ASKED QUESTIONS</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Everything you need to know about{" "}
            <span className="text-cyan-400">Motivecho</span>.
          </h2>
          <p className="text-sm text-zinc-400">
            Got questions? We have clear answers.
          </p>
        </div>

        {/* FAQ Accordion List */}
        <div className="space-y-3">
          {FAQS.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={index}
                className="rounded-2xl border border-white/10 bg-zinc-900/60 backdrop-blur-xl overflow-hidden transition-all hover:border-white/20"
              >
                <button
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="w-full p-5 sm:p-6 text-left flex items-center justify-between gap-4 focus:outline-none"
                >
                  <span className="font-semibold text-sm sm:text-base text-white">
                    {faq.question}
                  </span>
                  <div
                    className={`w-7 h-7 rounded-full bg-white/10 flex items-center justify-center shrink-0 transition-transform duration-300 ${
                      isOpen
                        ? "rotate-180 bg-emerald-500/20 text-emerald-400"
                        : "text-zinc-400"
                    }`}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </div>
                </button>

                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: "easeInOut" }}
                    >
                      <div className="px-5 sm:px-6 pb-5 sm:pb-6 text-xs sm:text-sm text-zinc-300 leading-relaxed border-t border-white/5 pt-3">
                        {faq.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
