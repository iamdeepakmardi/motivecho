"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Radar,
  Sparkles,
  ShieldCheck,
  Zap,
  Globe,
  Search,
  BellRing,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThinkingOrb } from "@/components/marketing/ThinkingOrb";

interface RadarPing {
  id: string;
  name: string;
  category: string;
  change: string;
  timeAgo: string;
  severity: "high" | "medium";
  x: string; // position in radar percentage
  y: string;
}

const RADAR_PINGS: RadarPing[] = [
  {
    id: "p1",
    name: "ScaleDB.io",
    category: "Pricing Drop",
    change: "Pro tier cut from $49 to $29 (-40%)",
    timeAgo: "4m ago",
    severity: "high",
    x: "28%",
    y: "32%",
  },
  {
    id: "p2",
    name: "VeloceHQ.com",
    category: "Positioning Shift",
    change: "Pivoted from 'Sales CRM' to 'Autonomous AI SDR'",
    timeAgo: "12m ago",
    severity: "high",
    x: "72%",
    y: "28%",
  },
  {
    id: "p3",
    name: "SupportFlow.ai",
    category: "Feature Drop",
    change: "Launched native WhatsApp Cloud API & handover",
    timeAgo: "26m ago",
    severity: "medium",
    x: "65%",
    y: "68%",
  },
  {
    id: "p4",
    name: "AuthVector.dev",
    category: "Packaging Change",
    change: "Removed free SAML SSO on Enterprise tier",
    timeAgo: "41m ago",
    severity: "high",
    x: "30%",
    y: "74%",
  },
];

export function HeroRadarSection() {
  const [selectedPing, setSelectedPing] = useState<RadarPing>(RADAR_PINGS[0]);
  const [testDomain, setTestDomain] = useState<string>("");
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulationResult, setSimulationResult] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = testDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");
    if (!clean) return;
    setIsSimulating(true);
    setSimulationResult(null);

    try {
      const res = await fetch("/api/vault/prewarm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: clean }),
      });
      const json = await res.json();
      if (json.success) {
        if (json.cached) {
          setSimulationResult(
            `Live Radar Vault: ${clean} is actively indexed. Historical diffs and visual archives ready.`,
          );
        } else {
          setSimulationResult(
            `Autonomous Dispatch: Enqueued ${clean} for headless screenshot capture and structural diff parsing.`,
          );
        }
      } else {
        setSimulationResult(
          `Demo Simulation: Identified pricing table, changelog, and API routes on ${clean}. 2 monitoring jobs queued.`,
        );
      }
    } catch {
      setSimulationResult(
        `Demo Simulation: Target domain ${clean} verified. Enqueued for automated crawler discovery.`,
      );
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <section className="relative w-full pt-16 md:pt-24 pb-16 px-4 overflow-hidden">
      {/* Aceternity-style Spotlight & Grid Beams */}
      <div className="absolute inset-0 bg-grid-white opacity-40 pointer-events-none" />

      {/* Radial Gradient Ambient Spotlight */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-to-b from-cyan-500/15 via-emerald-500/5 to-transparent rounded-full blur-3xl pointer-events-none" />

      <div className="container max-w-6xl mx-auto relative z-10">
        {/* Top Eyebrow Chip */}
        <div className="flex justify-center mb-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm backdrop-blur-md">
            <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Continuous Autonomous Competitor Motive Intelligence</span>
          </div>
        </div>

        {/* Hero Headline & Subtext */}
        <div className="text-center max-w-4xl mx-auto space-y-4">
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight text-balance leading-tight text-white">
            Never be blindsided by a{" "}
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
              competitor move
            </span>{" "}
            again.
          </h1>

          <p className="text-base sm:text-lg md:text-xl text-zinc-400 max-w-2xl mx-auto text-balance leading-relaxed">
            Motivecho continuously scans competitor pricing, positioning shifts,
            and secret feature rollouts — vectorizing motives into tactical
            sales battlecards.
          </p>

          {/* Primary Action Row */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Button
              asChild
              size="lg"
              className="relative group px-8 h-12 text-base font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-[0_0_30px_rgba(16,185,129,0.35)] transition-all overflow-hidden"
            >
              <Link href="/signup">
                {/* Shimmer button highlight */}
                <div className="absolute inset-0 w-1/2 h-full bg-white/25 skew-x-12 animate-shimmer pointer-events-none" />
                <span className="relative z-10 flex items-center">
                  Start Monitoring Free
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              size="lg"
              className="px-8 h-12 text-base border-white/15 bg-white/[0.03] hover:bg-white/10 text-zinc-200 backdrop-blur-md"
            >
              <a href="#live-diff-studio">
                <Radar className="mr-2 h-4 w-4 text-cyan-400" />
                Explore Live Demo
              </a>
            </Button>
          </div>

          {/* Instant Quick Domain Simulation Bar */}
          <div className="pt-6 max-w-lg mx-auto">
            <form
              onSubmit={handleSimulate}
              className="relative flex items-center"
            >
              <div className="relative w-full">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Enter competitor domain (e.g. linear.app)"
                  value={testDomain}
                  onChange={(e) => setTestDomain(e.target.value)}
                  className="w-full pl-10 pr-28 py-2.5 rounded-full bg-zinc-900/80 border border-white/15 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 shadow-inner backdrop-blur-md"
                />
                <button
                  type="submit"
                  disabled={isSimulating}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3.5 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {isSimulating ? "Scanning..." : "Simulate"}
                </button>
              </div>
            </form>

            {simulationResult && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-2 text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-500/30 px-3 py-1.5 rounded-lg text-left flex items-center gap-2"
              >
                <Zap className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>{simulationResult}</span>
              </motion.div>
            )}
          </div>
        </div>

        {/* Interactive Dual Radar HUD & Thinking Orb Stage */}
        <div className="mt-12 md:mt-16 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left: Interactive Radar Sweep Canvas (Col-span 7) */}
          <div className="lg:col-span-7 rounded-2xl border border-white/15 bg-zinc-950/70 backdrop-blur-xl p-5 shadow-2xl relative overflow-hidden">
            {/* Header Telemetry */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4 text-xs font-mono">
              <div className="flex items-center gap-2 text-zinc-300">
                <span className="flex h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
                <span className="font-semibold uppercase tracking-wider">
                  LIVE RADAR FREQUENCY HUD
                </span>
              </div>
              <div className="flex items-center gap-2 text-zinc-400 text-[11px]">
                <Globe className="h-3.5 w-3.5 text-emerald-400" />
                <span>GLOBAL RADAR MESH: ACTIVE</span>
              </div>
            </div>

            {/* Circular Radar Sweep Area */}
            <div className="relative w-full aspect-[4/3] max-h-[360px] rounded-xl bg-zinc-900/60 border border-white/10 overflow-hidden flex items-center justify-center">
              {/* Radar Grid Circles */}
              <div className="absolute w-[80%] h-[80%] rounded-full border border-emerald-500/15" />
              <div className="absolute w-[55%] h-[55%] rounded-full border border-emerald-500/20" />
              <div className="absolute w-[30%] h-[30%] rounded-full border border-emerald-500/25" />

              {/* Crosshairs */}
              <div className="absolute w-full h-[1px] bg-emerald-500/15" />
              <div className="absolute h-full w-[1px] bg-emerald-500/15" />

              {/* Rotating Radar Sweep Cone */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div
                  className={`w-full h-full rounded-full ${reduceMotion ? "" : "animate-radar-sweep"}`}
                >
                  <div className="w-1/2 h-1/2 origin-bottom-right bg-gradient-to-br from-emerald-500/30 via-emerald-500/5 to-transparent clip-path-radar" />
                </div>
              </div>

              {/* Center Radar Origin Beacon */}
              <div className="relative z-10 w-4 h-4 rounded-full bg-emerald-400 border-2 border-zinc-950 flex items-center justify-center shadow-[0_0_12px_#34d399]">
                <div className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
              </div>

              {/* Detected Competitor Ping Markers */}
              {RADAR_PINGS.map((ping) => {
                const isSelected = selectedPing.id === ping.id;
                return (
                  <button
                    key={ping.id}
                    onClick={() => setSelectedPing(ping)}
                    style={{ left: ping.x, top: ping.y }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 group z-20 transition-all ${
                      isSelected ? "scale-110" : "hover:scale-105"
                    }`}
                  >
                    {/* Ping Blip */}
                    <div
                      className={`relative flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-mono border backdrop-blur-md transition-all ${
                        isSelected
                          ? "bg-emerald-500 text-zinc-950 font-bold border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.5)]"
                          : "bg-zinc-950/85 text-zinc-300 border-white/20 hover:border-emerald-400/60"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          ping.severity === "high"
                            ? "bg-red-400 animate-pulse"
                            : "bg-cyan-400"
                        }`}
                      />
                      <span>{ping.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Ping Insight Card */}
            <div className="mt-3 p-3 rounded-xl bg-zinc-900/90 border border-white/10 flex items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">
                    {selectedPing.name}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-zinc-300">
                    {selectedPing.category}
                  </span>
                  <span className="text-[10px] text-zinc-500">
                    {selectedPing.timeAgo}
                  </span>
                </div>
                <p className="text-zinc-300 font-mono text-[11px]">
                  {selectedPing.change}
                </p>
              </div>

              <Button
                asChild
                size="sm"
                variant="outline"
                className="text-[11px] h-7 px-2.5 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 shrink-0"
              >
                <a href="#live-diff-studio">
                  Analyze Motive
                  <ArrowRight className="ml-1 h-3 w-3" />
                </a>
              </Button>
            </div>
          </div>

          {/* Right: Motivecho AI Thinking Orb Stage (Col-span 5) */}
          <div className="lg:col-span-5 rounded-2xl border border-white/15 bg-zinc-950/70 backdrop-blur-xl p-6 shadow-2xl flex flex-col items-center justify-center text-center relative">
            <div className="absolute top-4 left-4 flex items-center gap-1.5 text-xs font-mono text-zinc-400">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              <span>MOTIVECHO AI ORB</span>
            </div>

            <div className="w-full pt-4">
              <ThinkingOrb defaultState="scanning" showControls={true} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
