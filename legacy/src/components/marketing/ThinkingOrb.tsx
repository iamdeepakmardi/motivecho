"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Sparkles, Radio, ScanSearch, ShieldAlert, Zap } from "lucide-react";

export type OrbState = "scanning" | "vectorizing" | "diff_detected" | "battlecard_ready";

interface StateConfig {
  label: string;
  tagline: string;
  icon: typeof ScanSearch;
  badgeClass: string;
  orbGradient: string;
  glowColor: string;
  ringColor: string;
  telemetry: string;
}

const STATE_CONFIGS: Record<OrbState, StateConfig> = {
  scanning: {
    label: "Edge Crawling",
    tagline: "Scraping 42 DOM nodes on scaledb.io/pricing",
    icon: Radio,
    badgeClass: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    orbGradient: "from-cyan-500 via-blue-600 to-emerald-500",
    glowColor: "rgba(6, 182, 212, 0.4)",
    ringColor: "border-cyan-500/30",
    telemetry: "PROTOCOL: HTTP/3 · DOM_NORMALIZER: ACTIVE · NOISE_FILTER: STRIPPED",
  },
  vectorizing: {
    label: "Semantic Diffing",
    tagline: "Vectorizing structural shifts & pricing token vectors",
    icon: ScanSearch,
    badgeClass: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    orbGradient: "from-indigo-500 via-purple-600 to-cyan-400",
    glowColor: "rgba(99, 102, 241, 0.45)",
    ringColor: "border-indigo-500/30",
    telemetry: "EMBEDDING: Gemini-Flash · COSINE_DELTA: +0.41 · TAG: PRICING_DROP",
  },
  diff_detected: {
    label: "Motive Decoded",
    tagline: "Competitor motive: Slashing entry tier to intercept dev onboarding",
    icon: ShieldAlert,
    badgeClass: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    orbGradient: "from-amber-500 via-rose-600 to-purple-600",
    glowColor: "rgba(245, 158, 11, 0.45)",
    ringColor: "border-amber-500/30",
    telemetry: "IMPACT: HIGH · THREAT_SCORE: 89/100 · MOTIVE_ENGINE: GEMINI-2.0",
  },
  battlecard_ready: {
    label: "Battlecard Armed",
    tagline: "Generated counter-script dispatched to Slack #sales-intel",
    icon: Zap,
    badgeClass: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    orbGradient: "from-emerald-400 via-teal-500 to-cyan-500",
    glowColor: "rgba(16, 185, 129, 0.45)",
    ringColor: "border-emerald-500/30",
    telemetry: "PLAYBOOK: GENERATED · SLACK: BROADCAST · CONVERSION_LIFT: +18%",
  },
};

export function ThinkingOrb({
  defaultState = "scanning",
  showControls = true,
  className = "",
}: {
  defaultState?: OrbState;
  showControls?: boolean;
  className?: string;
}) {
  const [activeState, setActiveState] = useState<OrbState>(defaultState);
  const reduceMotion = useReducedMotion();
  const config = STATE_CONFIGS[activeState];
  const Icon = config.icon;

  return (
    <div className={`relative flex flex-col items-center justify-center ${className}`}>
      {/* Interactive State Switcher */}
      {showControls && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 p-1 bg-black/40 backdrop-blur-md rounded-full border border-white/10 mb-6 z-20">
          {(Object.keys(STATE_CONFIGS) as OrbState[]).map((stateKey) => {
            const item = STATE_CONFIGS[stateKey];
            const isActive = activeState === stateKey;
            const ItemIcon = item.icon;
            return (
              <button
                key={stateKey}
                onClick={() => setActiveState(stateKey)}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs rounded-full font-medium transition-all ${
                  isActive
                    ? "bg-white/15 text-white shadow-inner border border-white/20"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                }`}
              >
                <ItemIcon className="h-3 w-3" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Orb Visual Container */}
      <div className="relative w-48 h-48 sm:w-56 sm:h-56 md:w-64 md:h-64 flex items-center justify-center">
        {/* Outer Atmospheric Glow */}
        <div
          className="absolute inset-0 rounded-full filter blur-3xl opacity-60 transition-all duration-1000"
          style={{ backgroundColor: config.glowColor }}
        />

        {/* Outer Pulsing Sonar Ring 1 */}
        <motion.div
          animate={reduceMotion ? {} : { scale: [1, 1.4, 1], opacity: [0.3, 0, 0.3] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          className={`absolute inset-[-18px] rounded-full border border-dashed ${config.ringColor}`}
        />

        {/* Outer Pulsing Sonar Ring 2 */}
        <motion.div
          animate={reduceMotion ? {} : { scale: [1, 1.25, 1], opacity: [0.4, 0.1, 0.4] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
          className={`absolute inset-[-6px] rounded-full border ${config.ringColor}`}
        />

        {/* Rotating Concentric Radar Reticle */}
        <div className="absolute inset-2 rounded-full border border-white/10 flex items-center justify-center">
          <div className="w-full h-[1px] bg-white/10 absolute" />
          <div className="h-full w-[1px] bg-white/10 absolute" />
        </div>

        {/* Core Thinking Orb Mesh (Multi-layered gradient) */}
        <div className="relative w-36 h-36 sm:w-44 sm:h-44 md:w-48 md:h-48 rounded-full p-[2px] overflow-hidden shadow-2xl">
          {/* Rotating gradient background */}
          <div
            className={`absolute inset-0 bg-gradient-to-tr ${config.orbGradient} opacity-90 transition-all duration-700 ${
              reduceMotion ? "" : "animate-orb-rotate"
            }`}
            style={{ filter: "blur(20px)" }}
          />

          {/* Liquid Glass Inner Bubble */}
          <div className="relative w-full h-full rounded-full bg-zinc-950/70 backdrop-blur-xl border border-white/25 flex flex-col items-center justify-center text-center p-4 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)]">
            {/* Center Core Pulse */}
            <motion.div
              animate={reduceMotion ? {} : { scale: [0.95, 1.1, 0.95] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
              className={`w-12 h-12 rounded-full bg-gradient-to-br ${config.orbGradient} flex items-center justify-center shadow-lg shadow-black/40`}
            >
              <Icon className="h-6 w-6 text-white drop-shadow-md" />
            </motion.div>

            <span className="mt-2 text-[10px] font-mono font-semibold tracking-wider uppercase text-zinc-300">
              {config.label}
            </span>
          </div>
        </div>

        {/* Ambient Floating Particle Sparks */}
        <div className="absolute top-2 right-4 flex items-center gap-1 text-[10px] font-mono text-zinc-400 bg-black/60 px-2 py-0.5 rounded-md border border-white/10 backdrop-blur-md">
          <Sparkles className="h-2.5 w-2.5 text-cyan-400 animate-pulse" />
          <span>Motive AI</span>
        </div>
      </div>

      {/* Dynamic Telemetry Footer */}
      <div className="mt-4 text-center max-w-md px-4">
        <p className="text-sm font-medium text-zinc-200 transition-all duration-300">
          {config.tagline}
        </p>
        <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[10px] font-mono text-zinc-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>{config.telemetry}</span>
        </div>
      </div>
    </div>
  );
}
