"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  ArrowRight,
  Layers,
  Eye,
  ShieldAlert,
  CheckCircle2,
  Copy,
  Check,
  Zap,
  TrendingDown,
  Code2,
} from "lucide-react";
import { toast } from "sonner";

interface DiffScenario {
  id: string;
  category: string;
  competitor: string;
  domain: string;
  impact: "critical" | "high" | "medium";
  headline: string;
  beforeDate: string;
  afterDate: string;
  beforeContent: string;
  afterContent: string;
  visualBefore: { title: string; price: string; features: string[]; highlight?: string };
  visualAfter: { title: string; price: string; features: string[]; highlight?: string };
  motiveDecoded: string;
  strategicImplication: string;
  salesCounterScript: string;
}

const SCENARIOS: DiffScenario[] = [
  {
    id: "pricing",
    category: "Pricing Strategy",
    competitor: "ScaleDB (Supabase Rival)",
    domain: "scaledb.io/pricing",
    impact: "critical",
    headline: "Cut entry Pro tier by 40% ($49 → $29) and doubled included MAUs",
    beforeDate: "3 days ago",
    afterDate: "Detected 14m ago",
    beforeContent: `Pro Plan — $49/mo
• 100k Monthly Active Users
• 10GB Database Storage included
• 50GB Egress included ($0.15/GB overage)
• $15 per 50k additional active users`,
    afterContent: `Pro Plan — $29/mo  [-40% PRICE DROP]
• 250k Monthly Active Users [+150% CAPACITY]
• 25GB Database Storage included
• Unlimited Egress with pay-as-you-go ($0.08/GB)
• Free point-in-time recovery up to 7 days`,
    visualBefore: {
      title: "Pro Tier",
      price: "$49",
      features: ["100k Monthly Active Users", "10GB DB Storage", "50GB Bandwidth", "Basic Point-in-time Recovery"],
    },
    visualAfter: {
      title: "Pro Tier",
      price: "$29",
      features: ["250k MAUs (+150%)", "25GB DB Storage", "Unlimited Egress ($0.08/GB)", "7-Day Point-in-time Recovery"],
      highlight: "Price Slashed by 40%",
    },
    motiveDecoded:
      "ScaleDB is deliberately discounting entry pricing to intercept early-stage startup migrations and undercut Supabase before teams hit enterprise scale.",
    strategicImplication:
      "Prospects evaluating cloud databases will perceive ScaleDB as 40% cheaper for early MVPs, leading to higher trial signups.",
    salesCounterScript:
      "\"While ScaleDB lowered their entry sticker price, their pay-as-you-go storage and bandwidth overage rates compound rapidly above 250k MAU. Motivecho customers save ~32% on total cost of ownership with guaranteed SLAs and zero surprise egress surcharges.\"",
  },
  {
    id: "positioning",
    category: "ICP & Positioning",
    competitor: "VeloceHQ",
    domain: "velocehq.com",
    impact: "high",
    headline: "Pivoted hero tagline from 'Sales CRM' to 'Autonomous AI Outbound SDR'",
    beforeDate: "7 days ago",
    afterDate: "Detected 42m ago",
    beforeContent: `The Modern CRM for Outbound Sales Teams.
Track accounts, log calls, manage deal stages, and forecast revenue with zero spreadsheet friction.`,
    afterContent: `Your Autonomous AI Sales Workforce.
While your reps sleep, Veloce AI scouts accounts, composes hyper-personalized sequences, and books warm pipeline directly into your calendar.`,
    visualBefore: {
      title: "Workflow CRM Tool",
      price: "Per seat",
      features: ["Pipeline Kanban", "Activity Logging", "Revenue Forecasting", "Manual Email Sequences"],
    },
    visualAfter: {
      title: "Autonomous AI Agent",
      price: "Outcome based",
      features: ["Autonomous Prospect Research", "AI Personalized Sequencing", "Direct Calendar Booking", "Zero Human Data Entry"],
      highlight: "Pivot to AI Workforce Replacement",
    },
    motiveDecoded:
      "Repositioning away from commoditized CRM seat licensing toward high-ticket AI workforce replacement to justify enterprise contract minimums.",
    strategicImplication:
      "Competitor will attempt to displace SDR headcount budgets rather than software tool budgets during executive procurement.",
    salesCounterScript:
      "\"Veloce is marketing fully autonomous outreach, but customers report severe brand hallucination risks without human-in-the-loop review. Our platform combines high-velocity AI assistance with strict enterprise guardrails and CRM sync reliability.\"",
  },
  {
    id: "enterprise",
    category: "Packaging & Gating",
    competitor: "AuthVector",
    domain: "authvector.dev/pricing",
    impact: "critical",
    headline: "Gated SAML SSO behind Custom Enterprise Tier (Removed from Pro plan)",
    beforeDate: "12 days ago",
    afterDate: "Detected 2h ago",
    beforeContent: `Pro Plan ($99/mo):
• Up to 20 team members
• SAML 2.0 & OIDC SSO included
• Audit logs (30 days)
• Standard 99.9% uptime SLA`,
    afterContent: `Pro Plan ($99/mo):
• Up to 20 team members
• Social & Email Magic Link logins
• Audit logs (14 days)
[SAML 2.0 SSO REMOVED → NOW EXCLUSIVELY ENTERPRISE ($24k/yr minimum)]`,
    visualBefore: {
      title: "Pro Tier ($99/mo)",
      price: "$99/mo",
      features: ["SAML 2.0 SSO Included", "OIDC Integration", "30-Day Audit Logs"],
    },
    visualAfter: {
      title: "Pro Tier ($99/mo)",
      price: "$99/mo",
      features: ["Social Logins Only", "SAML SSO Removed (Moved to $24k Enterprise)"],
      highlight: "SAML SSO Tax Enforced",
    },
    motiveDecoded:
      "Instituted a classic enterprise SSO tax to force scaling Series A-B startups off self-serve plans into multi-year $24,000 sales-led agreements.",
    strategicImplication:
      "Mid-market engineering leads will be frustrated by sudden price extortion when their customers request Okta/Azure AD login.",
    salesCounterScript:
      "\"AuthVector now charges a $24,000 enterprise extortion fee just to enable Okta/Azure AD SSO. We believe security is a standard feature: SAML 2.0 is included natively on all our growth plans with zero upcharges.\"",
  },
];

export function InteractiveDiffStudio() {
  const [activeTab, setActiveTab] = useState<string>("pricing");
  const [viewMode, setViewMode] = useState<"side-by-side" | "visual" | "unified">("side-by-side");
  const [copied, setCopied] = useState<boolean>(false);

  const current = SCENARIOS.find((s) => s.id === activeTab) || SCENARIOS[0];

  const handleCopyBattlecard = () => {
    const textToCopy = `MOTIVECHO COMPETITOR BATTLECARD\nCompetitor: ${current.competitor} (${current.domain})\nMove: ${current.headline}\nMotive Decoded: ${current.motiveDecoded}\n\nSALES COUNTER-SCRIPT:\n${current.salesCounterScript}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    toast.success("Battlecard copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section id="live-diff-studio" className="w-full py-20 px-4 relative overflow-hidden">
      <div className="container max-w-6xl mx-auto relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Zap className="h-3.5 w-3.5" />
            <span>INTERACTIVE AI MOTIVE STUDIO</span>
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white">
            See competitor moves decoded into <span className="text-emerald-400">tactical battlecards</span>.
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto">
            Raw HTML diffs are noisy. Motivecho isolates what actually matters: price adjustments, feature gating, and messaging pivots.
          </p>
        </div>

        {/* Studio Window Card */}
        <div className="rounded-2xl border border-white/15 bg-zinc-950/80 backdrop-blur-xl shadow-2xl overflow-hidden">
          {/* Top Control Bar with Spring Transition Tabs */}
          <div className="p-4 sm:p-5 border-b border-white/10 bg-zinc-900/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Scenario Switcher Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-black/40 rounded-xl border border-white/10">
              {SCENARIOS.map((scenario) => {
                const isActive = activeTab === scenario.id;
                return (
                  <button
                    key={scenario.id}
                    onClick={() => setActiveTab(scenario.id)}
                    className={`relative px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      isActive ? "text-zinc-950" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="active-scenario-tab"
                        className="absolute inset-0 bg-emerald-400 rounded-lg shadow-sm"
                        transition={{ type: "spring", stiffness: 350, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      {scenario.category}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* View Mode Switcher */}
            <div className="flex items-center gap-2 self-end md:self-auto">
              <div className="flex items-center p-1 bg-black/40 rounded-lg border border-white/10 text-xs">
                <button
                  onClick={() => setViewMode("side-by-side")}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    viewMode === "side-by-side"
                      ? "bg-white/15 text-white font-medium"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Side-by-Side
                </button>
                <button
                  onClick={() => setViewMode("visual")}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    viewMode === "visual"
                      ? "bg-white/15 text-white font-medium"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Visual Cards
                </button>
                <button
                  onClick={() => setViewMode("unified")}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    viewMode === "unified"
                      ? "bg-white/15 text-white font-medium"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Unified Diff
                </button>
              </div>
            </div>
          </div>

          {/* Scenario Overview Banner */}
          <div className="p-5 sm:p-6 border-b border-white/10 bg-zinc-900/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base font-bold text-white">{current.competitor}</span>
                <span className="text-xs font-mono text-zinc-400">({current.domain})</span>
                <Badge
                  variant="outline"
                  className={`text-[11px] font-mono uppercase font-bold tracking-wider ${
                    current.impact === "critical"
                      ? "bg-red-500/10 text-red-400 border-red-500/30"
                      : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                  }`}
                >
                  {current.impact} Impact
                </Badge>
              </div>
              <p className="text-sm font-semibold text-zinc-200">{current.headline}</p>
            </div>

            <Button
              onClick={handleCopyBattlecard}
              size="sm"
              className="text-xs bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold gap-1.5 shrink-0 shadow-md shadow-emerald-500/20"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied" : "Copy Battlecard"}</span>
            </Button>
          </div>

          {/* Diff Content View Area */}
          <div className="p-5 sm:p-6 space-y-6">
            <AnimatePresence mode="wait">
              {viewMode === "side-by-side" && (
                <motion.div
                  key="side-by-side"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-4"
                >
                  {/* Before Box */}
                  <div className="rounded-xl border border-red-500/20 bg-red-950/20 p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono font-semibold text-red-400 pb-2 border-b border-red-500/20">
                      <span>PREVIOUS BASELINE ({current.beforeDate})</span>
                      <span className="text-[10px] bg-red-500/20 px-1.5 py-0.5 rounded">HISTORICAL</span>
                    </div>
                    <pre className="text-xs font-mono text-zinc-300 whitespace-pre-wrap leading-relaxed">
                      {current.beforeContent}
                    </pre>
                  </div>

                  {/* After Box */}
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono font-semibold text-emerald-400 pb-2 border-b border-emerald-500/20">
                      <span>DETECTED TODAY ({current.afterDate})</span>
                      <span className="text-[10px] bg-emerald-500/20 px-1.5 py-0.5 rounded animate-pulse">
                        LIVE REVISION
                      </span>
                    </div>
                    <pre className="text-xs font-mono text-white whitespace-pre-wrap leading-relaxed">
                      {current.afterContent}
                    </pre>
                  </div>
                </motion.div>
              )}

              {viewMode === "visual" && (
                <motion.div
                  key="visual"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-4"
                >
                  {/* Visual Before Card */}
                  <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-5 space-y-3 opacity-75">
                    <div className="text-xs font-mono text-zinc-400 uppercase">Old Layout Snapshot</div>
                    <div className="text-lg font-bold text-white">{current.visualBefore.title}</div>
                    <div className="text-2xl font-extrabold font-mono text-zinc-300">{current.visualBefore.price}</div>
                    <ul className="space-y-1.5 text-xs text-zinc-400">
                      {current.visualBefore.features.map((f, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <span className="h-1 w-1 rounded-full bg-zinc-500" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Visual After Card */}
                  <div className="rounded-xl border-2 border-emerald-500/40 bg-zinc-900/90 p-5 space-y-3 relative shadow-lg shadow-emerald-500/10">
                    {current.visualAfter.highlight && (
                      <div className="absolute top-3 right-3 text-[10px] font-mono font-bold bg-emerald-500 text-zinc-950 px-2 py-0.5 rounded-full">
                        {current.visualAfter.highlight}
                      </div>
                    )}
                    <div className="text-xs font-mono text-emerald-400 uppercase">New Layout Snapshot</div>
                    <div className="text-lg font-bold text-white">{current.visualAfter.title}</div>
                    <div className="text-2xl font-extrabold font-mono text-emerald-400">{current.visualAfter.price}</div>
                    <ul className="space-y-1.5 text-xs text-zinc-200">
                      {current.visualAfter.features.map((f, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </motion.div>
              )}

              {viewMode === "unified" && (
                <motion.div
                  key="unified"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="rounded-xl border border-white/10 bg-black/50 p-4 font-mono text-xs space-y-2"
                >
                  <div className="text-xs text-zinc-400 pb-2 border-b border-white/10 font-semibold">
                    UNIFIED GIT-STYLE STREAM DIFF
                  </div>
                  <div className="space-y-1">
                    <div className="text-red-400 bg-red-950/30 p-2.5 rounded border border-red-500/20">
                      - {current.beforeContent.replace(/\n/g, "\n- ")}
                    </div>
                    <div className="text-emerald-400 bg-emerald-950/30 p-2.5 rounded border border-emerald-500/20">
                      + {current.afterContent.replace(/\n/g, "\n+ ")}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Motive AI Playbook Breakdown */}
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/10 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase tracking-wider font-mono">
                  <Sparkles className="h-4 w-4" />
                  Motivecho AI Motive Decoder & Sales Script
                </div>
                <span className="text-[10px] font-mono text-zinc-400">MODEL: GEMINI-2.5-FLASH</span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
                {/* Motive Card */}
                <div className="p-3.5 rounded-lg bg-zinc-900/80 border border-white/10 space-y-1.5">
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5 text-cyan-400" />
                    Strategic Motive Decoded
                  </div>
                  <p className="text-zinc-300 leading-relaxed">{current.motiveDecoded}</p>
                </div>

                {/* Implication Card */}
                <div className="p-3.5 rounded-lg bg-zinc-900/80 border border-white/10 space-y-1.5">
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                    Marketplace Threat Implication
                  </div>
                  <p className="text-zinc-300 leading-relaxed">{current.strategicImplication}</p>
                </div>

                {/* Sales Script Card */}
                <div className="p-3.5 rounded-lg bg-zinc-900/90 border border-emerald-500/40 space-y-1.5">
                  <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Turnkey Rep Objection Script
                  </div>
                  <p className="text-zinc-200 italic leading-relaxed">{current.salesCounterScript}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
