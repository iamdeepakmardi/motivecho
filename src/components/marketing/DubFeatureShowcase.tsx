"use client";

import { useState } from "react";
import { Globe, Cpu, Send, CheckCircle2, ArrowRight } from "lucide-react";
import Link from "next/link";

export function DubFeatureShowcase() {
  const [activeStep, setActiveStep] = useState<number>(0);

  const steps = [
    {
      step: "01",
      title: "Autonomous Headless Crawling",
      subtitle:
        "Hourly high-resolution screenshots & structural DOM extraction",
      description:
        "Motivecho's distributed crawler renders dynamic JavaScript applications, capturing full-page screenshots, tracking pricing tables, and monitoring changelogs 24/7 without getting blocked.",
      icon: Globe,
      badgeColor: "bg-emerald-500",
      preview: {
        header: "CRAWLER RUNNER: ACTIVE",
        status: "Global radar nodes synchronized",
        items: [
          "Headless Chromium with stealth viewport rendering",
          "Automated detection of shadow DOM & pricing tables",
          "Sub-minute change hashing & alert triggers",
        ],
      },
    },
    {
      step: "02",
      title: "AI Motive Analysis",
      subtitle: "Understand why they changed, not just what changed",
      description:
        "A price cut isn't just a price cut. Our AI identifies whether your competitor is going upmarket, cutting costs, or trying to steal a specific segment from you — and tells you in plain English.",
      icon: Cpu,
      badgeColor: "bg-purple-500",
      preview: {
        header: "AI REASONING ENGINE",
        status: "Analysis complete in 1.4s",
        items: [
          "Identifies customer segment pivots (e.g. Mid-market to Enterprise)",
          "Evaluates competitive threat level and urgency rating",
          "Translates technical diffs into plain-English executive briefs",
        ],
      },
    },
    {
      step: "03",
      title: "Sales Counter-Script, Ready to Send",
      subtitle: "In your Slack, in your inbox, before the next call",
      description:
        "Never lose a deal because a prospect brings up a competitor move you haven't heard about. Motivecho dispatches ready-to-paste counter-scripts to Slack and email the moment a change is detected.",
      icon: Send,
      badgeColor: "bg-amber-500",
      preview: {
        header: "SALES DISPATCH: SLACK & EMAIL",
        status: "Instant battlecard dispatch ready",
        items: [
          "Instant Slack alert to #competitive-intel with diff summary",
          "1-click copy counter-script for discovery and negotiation calls",
          "Full change history searchable by competitor, date, and category",
        ],
      },
    },
  ];

  return (
    <section
      id="workflow"
      className="border-t border-neutral-200/80 bg-neutral-50/70 py-24 sm:py-32 relative overflow-hidden"
    >
      {/* Subtle background ambient glow */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-[400px] w-[700px] rounded-full bg-emerald-500/5 blur-[120px]" />
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 relative">
        <div className="mx-auto max-w-2xl text-center mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-xs font-mono font-semibold text-neutral-700 mb-3 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>CONTINUOUS INTELLIGENCE PIPELINE</span>
          </div>
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl sm:leading-tight">
            From stealth change to closed deal in 3 steps
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg">
            A competitor updates their pricing at 4 AM. By 9 AM standup, your
            reps have a ready-to-use counter-script.
          </p>
        </div>

        {/* 3 Step Interactive Workflow Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Step Selector Cards (Col-span 5) */}
          <div className="lg:col-span-5 space-y-3.5">
            {steps.map((s, idx) => {
              const isActive = activeStep === idx;
              const IconComponent = s.icon;
              return (
                <button
                  key={s.step}
                  onClick={() => setActiveStep(idx)}
                  className={`w-full text-left rounded-2xl p-5 border transition-all duration-200 cursor-pointer ${
                    isActive
                      ? "bg-white border-neutral-300 shadow-md ring-1 ring-neutral-900/5 scale-[1.01]"
                      : "bg-white/60 border-neutral-200/70 hover:bg-white hover:border-neutral-300 text-neutral-600 hover:shadow-xs"
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl text-white font-bold text-xs shadow-sm shrink-0 ${s.badgeColor}`}
                    >
                      <IconComponent className="h-4 w-4" />
                    </div>
                    <div>
                      <span
                        className={`text-[11px] font-mono font-bold tracking-wider ${
                          isActive ? "text-emerald-700" : "text-neutral-400"
                        }`}
                      >
                        STEP {s.step}
                      </span>
                      <h3 className="text-base font-bold text-neutral-900 leading-tight">
                        {s.title}
                      </h3>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-neutral-600 leading-relaxed pl-12.5">
                    {s.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right: Active Step Deep Dive Preview Card (Col-span 7) */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-neutral-200/90 bg-white p-7 sm:p-9 shadow-xl shadow-neutral-950/5 relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-4 mb-6">
                <div className="flex items-center gap-2 text-xs font-mono text-neutral-600">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="font-semibold text-neutral-900">
                    {steps[activeStep].preview.header}
                  </span>
                </div>
                <span className="text-xs font-mono font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-md shadow-2xs">
                  {steps[activeStep].preview.status}
                </span>
              </div>

              <h4 className="text-2xl font-bold tracking-tight text-neutral-900">
                {steps[activeStep].title}
              </h4>
              <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
                {steps[activeStep].description}
              </p>

              <div className="mt-6 space-y-3 pt-5 border-t border-neutral-100">
                {steps[activeStep].preview.items.map((item, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 text-xs font-medium text-neutral-700"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="mt-8 pt-5 border-t border-neutral-100 flex justify-between items-center text-xs">
                <span className="text-neutral-500 font-mono">
                  Always on. Never misses a move.
                </span>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 font-bold text-neutral-900 hover:text-emerald-700 transition-colors"
                >
                  <span>Start monitoring now</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
