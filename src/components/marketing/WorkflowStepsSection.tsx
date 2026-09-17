"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Globe,
  Cpu,
  Zap,
  ArrowRight,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface WorkflowStep {
  id: number;
  title: string;
  tagline: string;
  description: string;
  badge: string;
  icon: typeof Globe;
  terminalCode: string;
  highlights: string[];
}

const STEPS: WorkflowStep[] = [
  {
    id: 1,
    title: "1. Add Competitor Domain",
    tagline: "Autonomous URL discovery in 30 seconds",
    description:
      "Paste any competitor root domain. Motivecho automatically maps their pricing matrices, changelog endpoints, documentation, and product landing pages.",
    badge: "STEP 01: AUTO-DISCOVERY",
    icon: Globe,
    terminalCode: `$ motivecho add --domain scaledb.io
✓ Discovered 12 target endpoints:
  • /pricing [Priority: CRITICAL]
  • /changelog [Priority: HIGH]
  • /enterprise [Priority: HIGH]
✓ Cloudflare Edge Crawlers scheduled hourly`,
    highlights: [
      "Automatic sub-page discovery",
      "SPA & JavaScript rendering",
      "Zero proxy configuration needed",
    ],
  },
  {
    id: 2,
    title: "2. Edge Diffing & Motive Vectorization",
    tagline: "Sub-minute diff extraction with zero noise",
    description:
      "Every hour, headless edge nodes snapshot target DOMs. Our Gemini AI engine eliminates timestamp churn and isolates genuine pricing, packaging, and feature shifts.",
    badge: "STEP 02: AI VECTORIZATION",
    icon: Cpu,
    terminalCode: `$ motivecho analyze --diff scaledb.io/pricing
• Previous SHA: e4f91c (3 days ago)
• Detected SHA: 8a39b2 (Just now)
✓ Noise Filter: 14 harmless CSS/timestamp changes discarded
✓ Semantic Delta: Pro Plan dropped $49 -> $29 (-40.8%)
✓ Motive Vector: Aggressive startup onboarding capture`,
    highlights: [
      "99.4% false-alarm filtering",
      "Visual & HTML diff comparison",
      "Historical time machine revisions",
    ],
  },
  {
    id: 3,
    title: "3. Direct-to-Sales Battlecards",
    tagline: "Arm your team before prospects bring it up",
    description:
      "Receive executive digests and ready-to-use sales objection scripts pushed directly to Slack, email, or custom webhooks before your next prospect call.",
    badge: "STEP 03: TACTICAL EXECUTION",
    icon: Zap,
    terminalCode: `[SLACK DISPATCH: #sales-intel]
⚡ ScaleDB just dropped entry Pro pricing by 40%.
COUNTER-SCRIPT FOR REPS:
"While their entry price dropped, overage fees for storage
and egress compound fast. We guarantee fixed costs and enterprise SLAs."
✓ 1-Click Copy Battlecard attached`,
    highlights: [
      "Turnkey sales counter-scripts",
      "Weekly executive PDF digests",
      "Instant Slack & Webhook alerts",
    ],
  },
];

export function WorkflowStepsSection() {
  const [activeStep, setActiveStep] = useState<number>(1);
  const current = STEPS.find((s) => s.id === activeStep) || STEPS[0];
  const StepIcon = current.icon;

  return (
    <section className="w-full py-20 px-4 relative overflow-hidden">
      <div className="container max-w-6xl mx-auto relative z-10">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AUTONOMOUS PIPELINE</span>
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white">
            From competitor URL to{" "}
            <span className="text-emerald-400">armed battlecard</span> in 3
            steps.
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto">
            Set and forget your competitive watchlist. Motivecho does the heavy
            lifting 24/7.
          </p>
        </div>

        {/* Step Selector Pills */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {STEPS.map((step) => {
            const isActive = activeStep === step.id;
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                onClick={() => setActiveStep(step.id)}
                className={`p-5 rounded-2xl border text-left transition-all relative overflow-hidden ${
                  isActive
                    ? "bg-zinc-900 border-emerald-500/50 shadow-xl shadow-emerald-500/10"
                    : "bg-zinc-950/60 border-white/10 hover:border-white/25 hover:bg-zinc-900/40"
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="active-workflow-indicator"
                    className="absolute top-0 left-0 right-0 h-1 bg-emerald-400"
                    transition={{ type: "spring", stiffness: 350, damping: 30 }}
                  />
                )}
                <div className="flex items-center gap-3 mb-2">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      isActive
                        ? "bg-emerald-500 text-zinc-950"
                        : "bg-white/10 text-zinc-400"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-mono font-semibold text-zinc-400 uppercase tracking-wider">
                    {step.badge}
                  </span>
                </div>
                <h3 className="font-bold text-white text-base mb-1">
                  {step.title}
                </h3>
                <p className="text-xs text-zinc-400">{step.tagline}</p>
              </button>
            );
          })}
        </div>

        {/* Active Step Detailed Stage */}
        <div className="rounded-2xl border border-white/15 bg-zinc-950/80 backdrop-blur-xl p-6 sm:p-8 shadow-2xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
            >
              {/* Left Info Column (Col-span 5) */}
              <div className="lg:col-span-5 space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono bg-white/10 text-zinc-300">
                  <StepIcon className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{current.badge}</span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-bold text-white">
                  {current.title}
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  {current.description}
                </p>

                <div className="pt-2 space-y-2">
                  {current.highlights.map((highlight, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 text-xs text-zinc-200"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      <span>{highlight}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-4">
                  <Button
                    asChild
                    className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold"
                  >
                    <Link href="/signup">
                      Start with {current.title.split(" ")[1]}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>

              {/* Right Terminal Preview Column (Col-span 7) */}
              <div className="lg:col-span-7 rounded-xl border border-white/10 bg-black/80 p-4 sm:p-5 font-mono text-xs shadow-inner overflow-x-auto">
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10 text-zinc-500 text-[11px]">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
                    <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                    <span className="ml-2">
                      motivecho-cli // live-execution
                    </span>
                  </div>
                  <span>EDGE-RUNNER-V2</span>
                </div>

                <pre className="text-zinc-200 whitespace-pre-wrap leading-relaxed">
                  {current.terminalCode}
                </pre>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
