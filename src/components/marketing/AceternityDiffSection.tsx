"use client";

import React, { useState } from "react";
import { Compare } from "@/components/ui/compare";
import {
  ArrowRight,
  SlidersHorizontal,
  Zap,
  Lock,
  ExternalLink,
  Copy,
  CheckCircle2,
  AlertCircle,
  TrendingDown,
  Sparkles,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";

interface CompetitorCase {
  id: string;
  name: string;
  url: string;
  badge: string;
  beforeImage: string;
  afterImage: string;
  beforeDate: string;
  afterDate: string;
  changeSummary: string;
  motive: string;
  counterScript: string;
}

const COMPARISON_CASES: CompetitorCase[] = [
  {
    id: "linear",
    name: "Linear",
    url: "https://linear.app/pricing",
    badge: "ENTERPRISE PAYWALLING",
    beforeImage: "/screenshots/linear-pricing-before.svg",
    afterImage: "/screenshots/linear-pricing-after.svg",
    beforeDate: "Yesterday · 4:00 PM",
    afterDate: "Live Scan · Today 9:14 AM",
    changeSummary:
      "Added unpriced Enterprise tier; quietly moved SAML SSO, SCIM provisioning, and SIEM audit streaming behind annual sales contracts.",
    motive:
      "Linear is shifting aggressively upmarket to capture high-ACV enterprise accounts, leaving high-growth teams facing sudden contract negotiations for basic security.",
    counterScript:
      "When the prospect compares Linear's low entry pricing, ask: 'Are you planning on enforcing SAML SSO or SOC2 compliance? Because Linear just quietly locked those behind unpriced annual Enterprise sales contracts.'",
  },
  {
    id: "notion",
    name: "Notion",
    url: "https://notion.so/pricing",
    badge: "AI BUNDLING MOVE",
    beforeImage: "/screenshots/notion-pricing-before.svg",
    afterImage: "/screenshots/notion-pricing-after.svg",
    beforeDate: "Aug 28 · 11:30 AM",
    afterDate: "Live Scan · Today 11:42 AM",
    changeSummary:
      "Bundled unlimited Notion AI into Business tier at $15/seat with $0 add-on fee, effectively discounting total seat cost by $8/mo.",
    motive:
      "Defending against stand-alone AI search and knowledge base challengers by eliminating add-on friction and increasing platform stickiness.",
    counterScript:
      "Acknowledge Notion's free bundled AI, but emphasize our dedicated private data isolation and multi-model routing without exposing company context to shared training pools.",
  },
  {
    id: "raycast",
    name: "Raycast",
    url: "https://raycast.com/pricing",
    badge: "TIER RESTRUCTURING",
    beforeImage: "/screenshots/raycast-before.svg",
    afterImage: "/screenshots/raycast-after.svg",
    beforeDate: "Sep 01 · 9:00 AM",
    afterDate: "Live Scan · Today 2:05 PM",
    changeSummary:
      "Restructured Pro and Team limits, adding separate metering for cloud sync and developer extensions.",
    motive:
      "Monetizing power developers to improve unit economics ahead of enterprise expansion.",
    counterScript:
      "Highlight our all-inclusive pricing with zero micro-metering or usage ceilings for growing engineering organizations.",
  },
];

export function AceternityDiffSection() {
  const [selectedCaseId, setSelectedCaseId] = useState<string>("linear");
  const [sliderPosition, setSliderPosition] = useState<number>(50);
  const [copied, setCopied] = useState<boolean>(false);

  const activeCase =
    COMPARISON_CASES.find((c) => c.id === selectedCaseId) || COMPARISON_CASES[0];

  const handleSelectCase = (id: string) => {
    setSelectedCaseId(id);
    setSliderPosition(50);
  };

  const handleCopyScript = (script: string) => {
    navigator.clipboard.writeText(script);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section id="diff-engine" className="py-24 sm:py-32 bg-neutral-50/60 border-t border-neutral-200/80">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-mono font-semibold text-emerald-800 mb-3">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>HIGH-FIDELITY VISUAL DIFF RADAR</span>
          </div>
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl sm:leading-tight">
            See the exact change. Pixel by pixel.
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg">
            Drag the slider across live competitor page snapshots. See how Motivecho detects stealth pricing adjustments, unannounced paywalls, and packaging shifts the instant they deploy.
          </p>

          {/* Interactive Competitor Switcher Tabs */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {COMPARISON_CASES.map((item) => {
              const isActive = item.id === activeCase.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelectCase(item.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? "bg-neutral-900 text-white shadow-md scale-102"
                      : "bg-white text-neutral-600 border border-neutral-200 hover:border-neutral-300 hover:text-neutral-900"
                  }`}
                >
                  <span>{item.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase ${
                      isActive
                        ? "bg-neutral-800 text-emerald-400"
                        : "bg-neutral-100 text-neutral-500"
                    }`}
                  >
                    {item.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* macOS-style Browser Viewport with Image Compare */}
        <div className="max-w-5xl mx-auto shadow-2xl rounded-2xl overflow-hidden border border-neutral-300/80 bg-white">
          {/* Browser Chrome Bar */}
          <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-100/90 px-4 py-3 text-xs font-mono text-neutral-600">
            <div className="flex items-center gap-2">
              <div className="flex gap-1.5">
                <span className="h-3 w-3 rounded-full bg-red-400/80 inline-block" />
                <span className="h-3 w-3 rounded-full bg-amber-400/80 inline-block" />
                <span className="h-3 w-3 rounded-full bg-emerald-400/80 inline-block" />
              </div>
              <div className="hidden sm:flex items-center gap-1.5 ml-3 px-3 py-1 rounded-md bg-white border border-neutral-200 text-neutral-700 text-xs font-sans shadow-2xs">
                <Lock className="h-3 w-3 text-emerald-600" />
                <span className="font-mono text-[11px] font-medium">{activeCase.url}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Quick Split Presets */}
              <div className="flex items-center gap-1 bg-white border border-neutral-200 p-0.5 rounded-lg text-[10px] font-mono shadow-2xs">
                <button
                  type="button"
                  onClick={() => setSliderPosition(100)}
                  className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                    sliderPosition >= 95
                      ? "bg-neutral-900 text-white font-semibold"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  Before
                </button>
                <button
                  type="button"
                  onClick={() => setSliderPosition(50)}
                  className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                    sliderPosition >= 45 && sliderPosition <= 55
                      ? "bg-neutral-900 text-white font-semibold"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  50/50
                </button>
                <button
                  type="button"
                  onClick={() => setSliderPosition(0)}
                  className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                    sliderPosition <= 5
                      ? "bg-neutral-900 text-white font-semibold"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  After
                </button>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-900 text-white font-mono text-[11px] font-semibold shadow-xs">
                <SlidersHorizontal className="h-3 w-3 text-emerald-400 animate-pulse" />
                <span>DRAG SLIDER ↔</span>
              </div>
            </div>
          </div>

          {/* Image Compare Component Container */}
          <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] min-h-[380px] sm:min-h-[480px] bg-neutral-950">
            {/* Visual Overlays for Before / After */}
            <div className="pointer-events-none absolute top-4 left-4 z-20">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-950/90 backdrop-blur-md text-white font-mono text-[11px] font-medium border border-white/15 shadow-xl">
                <span className="h-1.5 w-1.5 rounded-full bg-neutral-400" />
                <span>BEFORE · {activeCase.beforeDate}</span>
              </span>
            </div>

            <div className="pointer-events-none absolute top-4 right-4 z-20">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/90 backdrop-blur-md text-emerald-300 font-mono text-[11px] font-semibold border border-emerald-500/40 shadow-xl">
                <Zap className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
                <span>AFTER · {activeCase.afterDate}</span>
              </span>
            </div>

            {/* Bottom Floating Hint */}
            <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-neutral-950/80 backdrop-blur-md border border-white/15 text-[11px] font-mono text-neutral-300 shadow-xl">
              <SlidersHorizontal className="h-3 w-3 text-emerald-400" />
              <span>Drag vertical line left & right to reveal hidden changes</span>
            </div>

            {/* High-Resolution Screenshot Compare Slider */}
            <Compare
              key={activeCase.id}
              firstImage={activeCase.beforeImage}
              secondImage={activeCase.afterImage}
              initialSliderPercentage={50}
              sliderPosition={sliderPosition}
              onSliderChange={setSliderPosition}
              slideMode="drag"
              className="w-full h-full rounded-none border-none"
            />
          </div>

          {/* Dynamic Commercial Takeaway & Sales Weaponization Bar */}
          <div className="p-5 sm:p-6 bg-white border-t border-neutral-200">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              {/* Detected Shift & Executive Motive */}
              <div className="lg:col-span-7 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">
                    DETECTED MUTATION
                  </span>
                  <span className="text-xs text-neutral-500 font-mono">
                    {activeCase.name} ({activeCase.url.replace("https://", "")})
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-semibold text-neutral-900 leading-snug">
                  {activeCase.changeSummary}
                </p>
                <div className="rounded-lg bg-neutral-50 p-3 border border-neutral-200/80 text-xs text-neutral-700 leading-relaxed">
                  <span className="font-semibold text-neutral-900 block mb-0.5">
                    Decoded Executive Motive:
                  </span>
                  &ldquo;{activeCase.motive}&rdquo;
                </div>
              </div>

              {/* Turnkey Sales Counter-Script Box */}
              <div className="lg:col-span-5 rounded-xl border border-amber-200/90 bg-amber-50/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                    <Sparkles className="h-3.5 w-3.5 text-amber-700" />
                    <span>SALES OBJECTION COUNTER-SCRIPT</span>
                  </div>
                  <button
                    onClick={() => handleCopyScript(activeCase.counterScript)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 hover:text-black bg-white px-2 py-1 rounded border border-amber-200 transition-colors"
                  >
                    <Copy className="h-3 w-3" />
                    <span>{copied ? "Copied!" : "Copy"}</span>
                  </button>
                </div>
                <p className="text-xs text-neutral-800 leading-relaxed font-mono bg-white p-2.5 rounded-lg border border-amber-200 shadow-2xs">
                  {activeCase.counterScript}
                </p>
                <div className="flex items-center justify-between text-[11px] text-amber-800/80 pt-0.5 font-medium">
                  <span>Formatted for sales discovery calls</span>
                  <Link
                    href="/signup"
                    className="font-bold text-neutral-900 hover:underline inline-flex items-center gap-0.5"
                  >
                    <span>Deploy radar &rarr;</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
