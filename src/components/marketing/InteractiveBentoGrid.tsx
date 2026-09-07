"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  Globe,
  TrendingUp,
  FileText,
  History,
  Send,
  Filter,
  CheckCircle2,
  Shield,
  Zap,
  Server,
  Sparkles,
  Sliders,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function InteractiveBentoGrid() {
  // Card 2: Interactive Pricing Sparkline state
  const [selectedPlan, setSelectedPlan] = useState<"starter" | "pro" | "enterprise">("pro");

  // Card 4: Historical Time Machine state
  const [timeIndex, setTimeIndex] = useState<number>(3);
  const timeSnapshots = [
    { date: "Jan 15", headline: "Simple Cloud DB", price: "$20/mo", tag: "v1.0" },
    { date: "Feb 02", headline: "Fast Serverless DB", price: "$35/mo", tag: "v1.4" },
    { date: "Mar 10", headline: "Enterprise DB Engine", price: "$49/mo", tag: "v2.0" },
    { date: "Today", headline: "Autonomous AI Data Cloud", price: "$29/mo", tag: "v3.1 (PRICE DROP)" },
  ];

  // Card 5: Omnichannel alert simulated channel
  const [activeChannel, setActiveChannel] = useState<"slack" | "email" | "webhook">("slack");

  return (
    <section className="w-full py-20 px-4 relative overflow-hidden bg-zinc-950/40">
      <div className="container max-w-6xl mx-auto relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <Sparkles className="h-3.5 w-3.5" />
            <span>MOTIVECHO CAPABILITIES</span>
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white">
            Engineered for <span className="text-cyan-400">zero false alarms</span> and maximum tactical speed.
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto">
            Autonomous web extraction, semantic diffing, and instant sales battlecards combined into a unified intelligence suite.
          </p>
        </div>

        {/* 6-Cell Asymmetric Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Cloudflare Edge Crawlers (Col-span 2) */}
          <div className="md:col-span-2 rounded-2xl border border-white/10 bg-zinc-900/60 backdrop-blur-xl p-6 relative overflow-hidden group hover:border-cyan-500/30 transition-all flex flex-col justify-between">
            <div className="space-y-2 z-10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase font-bold">
                  <Globe className="h-4 w-4" />
                  <span>Cloudflare Global Edge Workers</span>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  99.9% Uptime
                </span>
              </div>
              <h3 className="text-xl font-bold text-white">Sub-second DOM extraction across 300+ edge locations</h3>
              <p className="text-xs text-zinc-400 max-w-md">
                Distributed Workers bypass anti-scraping firewalls, dynamically render SPAs, and capture DOM structure with zero residential proxy lag.
              </p>
            </div>

            {/* Edge Node Visualizer */}
            <div className="mt-6 p-4 rounded-xl bg-black/50 border border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-zinc-900/80 border border-white/5 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-[10px]">
                  <span>US-EAST (IAD)</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                </div>
                <div className="text-white font-bold">14ms</div>
                <div className="text-[10px] text-zinc-500">CRAWLING 420/s</div>
              </div>

              <div className="p-2.5 rounded-lg bg-zinc-900/80 border border-white/5 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-[10px]">
                  <span>EU-WEST (LHR)</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                </div>
                <div className="text-white font-bold">22ms</div>
                <div className="text-[10px] text-zinc-500">CRAWLING 380/s</div>
              </div>

              <div className="p-2.5 rounded-lg bg-zinc-900/80 border border-white/5 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-[10px]">
                  <span>AP-EAST (NRT)</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                </div>
                <div className="text-white font-bold">31ms</div>
                <div className="text-[10px] text-zinc-500">CRAWLING 290/s</div>
              </div>

              <div className="p-2.5 rounded-lg bg-zinc-900/80 border border-white/5 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-[10px]">
                  <span>AP-SOUTH (BOM)</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                </div>
                <div className="text-white font-bold">28ms</div>
                <div className="text-[10px] text-zinc-500">CRAWLING 310/s</div>
              </div>
            </div>
          </div>

          {/* Card 2: Pricing Anomaly Sparkline (Col-span 1) */}
          <div className="rounded-2xl border border-white/10 bg-zinc-900/60 backdrop-blur-xl p-6 relative overflow-hidden group hover:border-emerald-500/30 transition-all flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-emerald-400 font-mono text-xs uppercase font-bold">
                <div className="flex items-center gap-1.5">
                  <TrendingUp className="h-4 w-4" />
                  <span>Pricing Tracker</span>
                </div>
                <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20">
                  REAL-TIME
                </span>
              </div>
              <h3 className="text-lg font-bold text-white">Packaging & Tier Shift Detector</h3>
              <p className="text-xs text-zinc-400">
                Track sudden per-seat price hikes, stealth usage limits, and enterprise paywalls.
              </p>
            </div>

            {/* Interactive Price Selector Preview */}
            <div className="mt-4 p-3 rounded-xl bg-black/50 border border-white/10 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <button
                  onClick={() => setSelectedPlan("starter")}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                    selectedPlan === "starter" ? "bg-white/20 text-white" : "text-zinc-400"
                  }`}
                >
                  Starter ($19)
                </button>
                <button
                  onClick={() => setSelectedPlan("pro")}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                    selectedPlan === "pro" ? "bg-emerald-500 text-zinc-950 font-bold" : "text-zinc-400"
                  }`}
                >
                  Pro ($29)
                </button>
                <button
                  onClick={() => setSelectedPlan("enterprise")}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                    selectedPlan === "enterprise" ? "bg-white/20 text-white" : "text-zinc-400"
                  }`}
                >
                  Enterprise (Custom)
                </button>
              </div>

              <div className="text-center p-2 rounded bg-zinc-900/80 border border-white/5">
                <span className="text-xs text-zinc-400">Calculated Margin Impact: </span>
                <span className="text-xs font-mono font-bold text-emerald-400">
                  {selectedPlan === "starter" ? "No change" : selectedPlan === "pro" ? "-40.8% Price Drop Detected" : "+$24k/yr Enterprise Paywall"}
                </span>
              </div>
            </div>
          </div>

          {/* Card 3: Executive Weekly Digests (Col-span 1) */}
          <div className="rounded-2xl border border-white/10 bg-zinc-900/60 backdrop-blur-xl p-6 relative overflow-hidden group hover:border-indigo-500/30 transition-all flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-indigo-400 font-mono text-xs uppercase font-bold">
                <FileText className="h-4 w-4" />
                <span>Executive Briefs</span>
              </div>
              <h3 className="text-lg font-bold text-white">Monday Morning Intelligence Digest</h3>
              <p className="text-xs text-zinc-400">
                Automated synthesized PDF briefings for executive leadership and sales teams.
              </p>
            </div>

            <div className="mt-4 p-3.5 rounded-xl bg-black/50 border border-white/10 space-y-2 text-xs">
              <div className="flex items-center justify-between text-zinc-300 font-semibold border-b border-white/10 pb-2">
                <span>WEEK 36 BRIEFING</span>
                <span className="text-[10px] font-mono text-emerald-400">READY TO SEND</span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-zinc-400">
                <li className="flex items-center gap-1.5">
                  <span className="h-1 w-1 rounded-full bg-emerald-400" />
                  <span>3 Pricing shifts in database category</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="h-1 w-1 rounded-full bg-cyan-400" />
                  <span>2 Enterprise feature paywalls erected</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Card 4: Historical Time Machine Slider (Col-span 2) */}
          <div className="md:col-span-2 rounded-2xl border border-white/10 bg-zinc-900/60 backdrop-blur-xl p-6 relative overflow-hidden group hover:border-amber-500/30 transition-all flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-amber-400 font-mono text-xs uppercase font-bold">
                  <History className="h-4 w-4" />
                  <span>DOM Time Machine</span>
                </div>
                <span className="text-[11px] font-mono text-zinc-400">
                  REVISION: {timeSnapshots[timeIndex].tag}
                </span>
              </div>
              <h3 className="text-xl font-bold text-white">Historical Page Evolution Timeline</h3>
              <p className="text-xs text-zinc-400 max-w-md">
                Scrub back through months of competitor revisions to see how their positioning and features shifted over time.
              </p>
            </div>

            {/* Interactive Slider Scrub Bar */}
            <div className="mt-6 p-4 rounded-xl bg-black/50 border border-white/10 space-y-4">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                {timeSnapshots.map((snap, idx) => (
                  <button
                    key={idx}
                    onClick={() => setTimeIndex(idx)}
                    className={`transition-colors ${
                      timeIndex === idx ? "text-amber-400 font-bold" : "hover:text-zinc-200"
                    }`}
                  >
                    {snap.date}
                  </button>
                ))}
              </div>

              {/* Slider Input */}
              <input
                type="range"
                min="0"
                max={timeSnapshots.length - 1}
                value={timeIndex}
                onChange={(e) => setTimeIndex(parseInt(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />

              {/* Active Snapshot Preview */}
              <div className="p-3 rounded-lg bg-zinc-900/90 border border-amber-500/20 flex items-center justify-between text-xs">
                <div>
                  <span className="text-zinc-500 text-[10px] font-mono uppercase block">Snapshot Headline:</span>
                  <span className="text-white font-bold">&quot;{timeSnapshots[timeIndex].headline}&quot;</span>
                </div>
                <div className="text-right">
                  <span className="text-zinc-500 text-[10px] font-mono uppercase block">Pricing:</span>
                  <span className="font-mono font-bold text-amber-400">{timeSnapshots[timeIndex].price}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Card 5: Omnichannel Alerting (Col-span 1) */}
          <div className="rounded-2xl border border-white/10 bg-zinc-900/60 backdrop-blur-xl p-6 relative overflow-hidden group hover:border-cyan-500/30 transition-all flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-cyan-400 font-mono text-xs uppercase font-bold">
                <Send className="h-4 w-4" />
                <span>Omnichannel Alerts</span>
              </div>
              <h3 className="text-lg font-bold text-white">Instant Channel Dispatch</h3>
              <p className="text-xs text-zinc-400">
                Push live competitor battlecards into Slack, Discord, Email, or custom Webhooks.
              </p>
            </div>

            <div className="mt-4 p-3 rounded-xl bg-black/50 border border-white/10 space-y-3 text-xs">
              <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-lg border border-white/5">
                <button
                  onClick={() => setActiveChannel("slack")}
                  className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors ${
                    activeChannel === "slack" ? "bg-cyan-500 text-zinc-950 font-bold" : "text-zinc-400"
                  }`}
                >
                  Slack
                </button>
                <button
                  onClick={() => setActiveChannel("email")}
                  className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors ${
                    activeChannel === "email" ? "bg-cyan-500 text-zinc-950 font-bold" : "text-zinc-400"
                  }`}
                >
                  Email
                </button>
                <button
                  onClick={() => setActiveChannel("webhook")}
                  className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors ${
                    activeChannel === "webhook" ? "bg-cyan-500 text-zinc-950 font-bold" : "text-zinc-400"
                  }`}
                >
                  Webhook
                </button>
              </div>

              <div className="p-2.5 rounded bg-zinc-900 font-mono text-[11px] text-zinc-300 space-y-1">
                <div className="text-cyan-400">#sales-battlecards</div>
                <div className="text-zinc-400">⚡ ScaleDB price cut detected (-40%). Battlecard ready for next prospect call.</div>
              </div>
            </div>
          </div>

          {/* Card 6: AI Noise-Cancelling Filter (Col-span 2) */}
          <div className="md:col-span-2 rounded-2xl border border-white/10 bg-zinc-900/60 backdrop-blur-xl p-6 relative overflow-hidden group hover:border-emerald-500/30 transition-all flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs uppercase font-bold">
                  <Filter className="h-4 w-4" />
                  <span>Semantic Noise Cancelling</span>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                  99.4% Noise Discarded
                </span>
              </div>
              <h3 className="text-xl font-bold text-white">Zero alert fatigue from harmless CSS tweaks & copyright updates</h3>
              <p className="text-xs text-zinc-400 max-w-md">
                Our Gemini engine strips away cookie banner updates, timestamp churn, and CSS reshuffling, alerting you exclusively to revenue-critical business moves.
              </p>
            </div>

            <div className="mt-6 p-4 rounded-xl bg-black/50 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-red-950/20 border border-red-500/20 space-y-1 opacity-70">
                <div className="font-semibold text-red-400 flex items-center gap-1.5">
                  <span className="line-through">Discarded Noise</span>
                </div>
                <p className="text-[11px] text-zinc-400 font-mono">
                  &quot;© 2025 → © 2026&quot;, blog date update, cookie banner padding change.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-500/30 space-y-1">
                <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Surfaced Strategic Signal</span>
                </div>
                <p className="text-[11px] text-zinc-300 font-mono">
                  &quot;Pro Plan MAU allowance raised 100k → 250k with price drop to $29.&quot;
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
