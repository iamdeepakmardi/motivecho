"use client";

import React from "react";
import { WobbleCard } from "@/components/ui/wobble-card";
import {
  Brain,
  ShieldCheck,
  Zap,
  Flame,
  ArrowRight,
  TrendingUp,
  Sparkles,
} from "lucide-react";
import Link from "next/link";

export function AceternityWobbleSection() {
  return (
    <section className="py-24 sm:py-32 bg-neutral-50/50 border-t border-neutral-200/80">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center mb-14">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 text-xs font-mono font-semibold text-neutral-700 mb-3 border border-neutral-200">
            <Zap className="h-3.5 w-3.5 text-emerald-600" />
            <span>UNFAIR COMMERCIAL ADVANTAGE</span>
          </div>
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl sm:leading-tight">
            Built different than legacy change detectors
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg">
            Stop drowning in generic screenshot alerts. Motivecho gives you strategic insight and sales weapons before your rivals launch their campaign.
          </p>
        </div>

        {/* Aceternity Wobble Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {/* Card 1: Span 2 - AI Motive Vector Engine */}
          <WobbleCard
            containerClassName="col-span-1 lg:col-span-2 h-full bg-white border border-neutral-200/90 shadow-sm hover:shadow-md"
            className=""
          >
            <div className="max-w-md">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-purple-50 text-purple-700 font-mono text-xs font-semibold mb-3 border border-purple-200">
                <Brain className="h-3.5 w-3.5" />
                <span>COMMERCIAL REASONING</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900">
                Strategic Motive Vector Engine
              </h3>
              <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
                Legacy tools spam you whenever a pixel moves. Motivecho is the only engine that understands <em>why</em> they moved it. We synthesize pricing changes, SLA adjustments, and positioning rewrites into executive motive vectors.
              </p>

              <div className="mt-6 flex flex-wrap gap-2 text-xs font-mono text-neutral-600">
                <span className="px-2.5 py-1 rounded bg-neutral-100 border border-neutral-200">
                  Threat Scoring (1-10)
                </span>
                <span className="px-2.5 py-1 rounded bg-neutral-100 border border-neutral-200">
                  Target Segment Shifts
                </span>
                <span className="px-2.5 py-1 rounded bg-neutral-100 border border-neutral-200">
                  Hidden Downgrade Detection
                </span>
              </div>
            </div>
          </WobbleCard>

          {/* Card 2: Span 1 - Zero False Positives */}
          <WobbleCard
            containerClassName="col-span-1 h-full bg-white border border-neutral-200/90 shadow-sm hover:shadow-md"
            className=""
          >
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 font-mono text-xs font-semibold mb-3 border border-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>ZERO FALSE POSITIVES</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900">
                Commercial Filter
              </h3>
              <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
                Multi-region surveillance renders single-page apps, dismisses cookie consent dialogs, and filters dynamic session noise automatically.
              </p>

              <div className="mt-6 rounded-lg bg-neutral-50 p-3 border border-neutral-200 text-xs font-mono text-neutral-700 space-y-1">
                <div className="text-emerald-700 font-semibold">99.8% Noise Filter Rate</div>
                <div className="text-neutral-500 text-[11px]">Zero alerts for meaningless CSS shifts</div>
              </div>
            </div>
          </WobbleCard>

          {/* Card 3: Span 3 - Instant Sales Weaponization */}
          <WobbleCard
            containerClassName="col-span-1 lg:col-span-3 h-full bg-gradient-to-r from-neutral-50 via-white to-amber-50/30 border border-neutral-200/90 shadow-sm hover:shadow-md"
            className=""
          >
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 font-mono text-xs font-semibold mb-3 border border-amber-200">
                  <Flame className="h-3.5 w-3.5" />
                  <span>SALES ACCELERATION</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900">
                  Turn competitor pivots into pipeline before your next sales call
                </h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  When a competitor changes pricing or drops a feature, your reps get instantaneous talking points, trap questions, and objection handling scripts in Slack before the prospect even brings it up.
                </p>
              </div>

              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-neutral-800 transition-all shrink-0"
              >
                <span>Deploy Motive Radar</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </WobbleCard>
        </div>
      </div>
    </section>
  );
}
