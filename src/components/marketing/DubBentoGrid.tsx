"use client";

import { useState } from "react";
import {
  Globe,
  Cpu,
  ShieldCheck,
  Zap,
  Bot,
  SlidersHorizontal,
  BellRing,
  Layers,
  ArrowRight,
  CheckCircle2,
  FileCode,
  Radar,
  Lock,
  Tag,
  Search,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";

export function DubBentoGrid() {
  const [activeFeature, setActiveFeature] = useState<number>(1);

  const pills = [
    { label: "Pricing tracking", icon: Tag, color: "text-emerald-700 bg-emerald-50 border-emerald-200" },
    { label: "Headless Chromium", icon: Globe, color: "text-blue-700 bg-blue-50 border-blue-200" },
    { label: "Hourly edge alerts", icon: Zap, color: "text-amber-700 bg-amber-50 border-amber-200" },
    { label: "Gemini 2.0 Motive Engine", icon: Bot, color: "text-purple-700 bg-purple-50 border-purple-200" },
    { label: "motivecho.com/radar", icon: Radar, color: "text-neutral-900 bg-white border-neutral-300 font-semibold shadow-xs" },
    { label: "Slack webhooks", icon: BellRing, color: "text-rose-700 bg-rose-50 border-rose-200" },
    { label: "Turnkey battlecards", icon: ShieldCheck, color: "text-orange-700 bg-orange-50 border-orange-200" },
    { label: "DOM text diffs", icon: FileCode, color: "text-cyan-700 bg-cyan-50 border-cyan-200" },
    { label: "Shadow DOM parsing", icon: Layers, color: "text-indigo-700 bg-indigo-50 border-indigo-200" },
    { label: "Multi-region proxies", icon: Lock, color: "text-neutral-700 bg-neutral-100 border-neutral-200" },
    { label: "Changelog sync", icon: SlidersHorizontal, color: "text-teal-700 bg-teal-50 border-teal-200" },
  ];

  const columns = [
    {
      id: 0,
      icon: Globe,
      title: "Autonomous website monitoring",
      description:
        "Hourly high-resolution screenshots and DOM diff extraction across competitor pricing, packaging, and changelog pages.",
      badge: "CRAWL ENGINE",
    },
    {
      id: 1,
      icon: Cpu,
      title: "Strategic motive vectorization",
      description:
        "Gemini AI analyzes positioning pivots, tier restructuring, and stealth releases to decode your rival's true business intent.",
      badge: "AI REASONER",
    },
    {
      id: 2,
      icon: ShieldCheck,
      title: "Turnkey sales battlecards",
      description:
        "Objection-handling counter-scripts and talk tracks automatically generated and synced to Slack before your next sales call.",
      badge: "SALES WEAPON",
    },
  ];

  return (
    <section id="features" className="py-24 sm:py-32 bg-white border-t border-neutral-200/80">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Section Header */}
        <div className="mx-auto max-w-2xl text-center mb-16">
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl sm:leading-tight">
            Built for modern competitive intelligence
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg leading-relaxed">
            Everything your product marketing, revenue, and executive teams need to anticipate competitor moves.
          </p>
        </div>

        {/* Dub.co Floating Pills Stage (Matching dub_bento_cards_1_1789544995467.png) */}
        <div className="rounded-3xl border border-neutral-200/80 bg-neutral-50/50 p-8 sm:p-14 overflow-hidden relative shadow-xs">
          {/* Faint Grid Background */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] opacity-60" />

          {/* Floating Pill Matrix */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 sm:gap-4 max-w-4xl mx-auto py-6">
            {pills.map((pill, idx) => {
              const IconComp = pill.icon;
              return (
                <div
                  key={idx}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium shadow-xs transition-all hover:scale-105 ${pill.color}`}
                >
                  <IconComp className="h-3.5 w-3.5 shrink-0" />
                  <span>{pill.label}</span>
                </div>
              );
            })}
          </div>

          {/* 3 Clean Feature Columns Below Pills */}
          <div className="relative z-10 mt-12 pt-10 border-t border-neutral-200/80 grid grid-cols-1 md:grid-cols-3 gap-8">
            {columns.map((col) => {
              const IconComp = col.icon;
              const isActive = activeFeature === col.id;
              return (
                <button
                  key={col.id}
                  onClick={() => setActiveFeature(col.id)}
                  className={`text-left p-4 rounded-xl transition-all cursor-pointer ${
                    isActive
                      ? "bg-white border-l-2 border-l-neutral-900 shadow-sm border border-neutral-200"
                      : "hover:bg-white/60"
                  }`}
                >
                  <div className="flex items-center gap-2 text-neutral-800">
                    <IconComp className="h-4 w-4" />
                    <span className="text-xs font-mono font-semibold text-neutral-400">
                      {col.badge}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-neutral-900">
                    {col.title}
                  </h3>
                  <p className="mt-2 text-xs text-neutral-600 leading-relaxed">
                    {col.description}
                  </p>
                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-neutral-900 hover:text-neutral-600">
                    <span>Learn more</span>
                    <ArrowRight className="h-3 w-3" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
