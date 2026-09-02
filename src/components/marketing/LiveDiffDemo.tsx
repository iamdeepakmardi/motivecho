"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight, Layers, Eye, ShieldAlert, CheckCircle2 } from "lucide-react";
import Link from "next/link";

interface DemoScenario {
  id: string;
  competitor: string;
  domain: string;
  category: string;
  impact: "high" | "medium";
  title: string;
  before: string;
  after: string;
  explanation: string;
  implication: string;
  counterAction: string;
}

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "pricing",
    competitor: "Supabase Alternative (ScaleDB)",
    domain: "scaledb.io",
    category: "Pricing & Packaging",
    impact: "high",
    title: "Lowered Pro Tier entry price & introduced pay-as-you-go overages",
    before: `Pro Plan — $49/mo
• 100k Monthly Active Users
• 10GB Database Storage
• 50GB Egress included
• $15 per 50k additional users`,
    after: `Pro Plan — $29/mo  [PRICE DROP -40%]
• 250k Monthly Active Users [EXPANDED +150%]
• 25GB Database Storage
• Unlimited Egress with Pay-as-you-go ($0.08/GB)
• Free automatic backups & point-in-time recovery`,
    explanation:
      "ScaleDB reduced their entry pro tier price by 40% while expanding MAU allowance by 2.5x to capture developer teams at earlier project stages.",
    implication:
      "Mid-market deals evaluating self-serve databases may perceive ScaleDB as significantly more cost-effective during prototyping.",
    counterAction:
      "Emphasize total cost of ownership including enterprise reliability, SLAs, and dedicated compliance support in sales qualification decks.",
  },
  {
    id: "positioning",
    competitor: "CRM Competitor (VeloceHQ)",
    domain: "velocehq.com",
    category: "Positioning & Messaging",
    impact: "high",
    title: "Repositioned from 'Sales CRM' to 'Autonomous AI Sales Representative'",
    before: `The modern CRM built for fast-moving outbound sales teams. Track leads, manage pipelines, and forecast revenue with zero manual entry.`,
    after: `Your Autonomous AI Sales Agent. While you sleep, Veloce researches prospects, crafts personalized WhatsApp & email sequences, and books qualified meetings.`,
    explanation:
      "Competitor transitioned core brand tagline from workflow automation to autonomous agents doing outbound execution.",
    implication:
      "Direct threat for prospects seeking AI-first workforce replacement rather than traditional dashboard tooling.",
    counterAction:
      "Launch battlecard highlighting human-in-the-loop safety, CRM sync accuracy, and avoidance of AI hallucination in customer conversations.",
  },
  {
    id: "feature",
    competitor: "Helpdesk Engine (SupportFlow)",
    domain: "supportflow.ai",
    category: "Product & Integrations",
    impact: "medium",
    title: "Added native WhatsApp Cloud API & Multi-agent handover",
    before: `Channels: Email, Live Webchat, Slack Community Integration.`,
    after: `Channels: Email, Live Webchat, Slack Community, Native Meta WhatsApp Cloud API, and automated agent supervisor routing.`,
    explanation:
      "Added official WhatsApp Cloud API integration to tap into emerging direct messaging customer support channels.",
    implication:
      "Accelerates their adoption in mobile-first international markets.",
    counterAction:
      "Highlight our real-time webhook routing, instant media uploads, and end-to-end conversation analytics.",
  },
];

export function LiveDiffDemo() {
  const [activeScenarioId, setActiveScenarioId] = useState<string>("pricing");
  const [viewMode, setViewMode] = useState<"split" | "unified">("split");

  const current =
    DEMO_SCENARIOS.find((s) => s.id === activeScenarioId) || DEMO_SCENARIOS[0];

  return (
    <div className="w-full max-w-5xl mx-auto rounded-2xl border bg-card/70 backdrop-blur-md shadow-2xl overflow-hidden text-left border-border/80">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b px-6 py-4 gap-3 bg-muted/40">
        <div className="flex items-center gap-3">
          <div className="flex space-x-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500/80" />
            <div className="w-3 h-3 rounded-full bg-amber-500/80" />
            <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
          </div>
          <span className="text-xs font-mono text-muted-foreground">
            competitor-radar://diff-inspector/live-feed
          </span>
        </div>

        {/* Scenario Selector */}
        <div className="flex items-center gap-1.5 p-1 bg-background/80 rounded-lg border text-xs">
          {DEMO_SCENARIOS.map((scenario) => (
            <button
              key={scenario.id}
              onClick={() => setActiveScenarioId(scenario.id)}
              className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                activeScenarioId === scenario.id
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {scenario.category}
            </button>
          ))}
        </div>
      </div>

      {/* Meta Info Banner */}
      <div className="p-6 border-b bg-background/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-foreground text-base">
              {current.competitor}
            </span>
            <span className="text-xs font-mono text-muted-foreground">
              ({current.domain})
            </span>
            <Badge
              variant="outline"
              className="text-[11px] bg-red-500/10 text-red-500 border-red-500/20 font-semibold uppercase tracking-wider"
            >
              {current.impact} Impact
            </Badge>
          </div>
          <h3 className="text-sm font-semibold text-foreground/90">
            {current.title}
          </h3>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <Button
            size="sm"
            variant="outline"
            className="text-xs h-8 gap-1.5"
            onClick={() => setViewMode(viewMode === "split" ? "unified" : "split")}
          >
            <Layers className="h-3.5 w-3.5" />
            {viewMode === "split" ? "Switch to Unified" : "Switch to Side-by-Side"}
          </Button>
          <Button asChild size="sm" className="text-xs h-8 gap-1.5">
            <Link href="/signup">
              Try on your domain
              <ArrowRight className="h-3 w-3" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Diff Content Section */}
      <div className="p-6 space-y-6">
        {viewMode === "split" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Before (Previous Snapshot) */}
            <div className="rounded-xl border border-red-500/20 bg-red-950/10 dark:bg-red-950/20 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-red-500 pb-2 border-b border-red-500/20">
                <span>PREVIOUS SNAPSHOT (3 DAYS AGO)</span>
                <span className="font-mono text-[10px]">BASELINE</span>
              </div>
              <pre className="text-xs font-mono text-muted-foreground/90 whitespace-pre-wrap leading-relaxed">
                {current.before}
              </pre>
            </div>

            {/* After (Current Snapshot) */}
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/10 dark:bg-emerald-950/20 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-500 pb-2 border-b border-emerald-500/20">
                <span>DETECTED TODAY</span>
                <span className="font-mono text-[10px] bg-emerald-500/20 text-emerald-500 px-1.5 py-0.5 rounded">
                  NEW REVISION
                </span>
              </div>
              <pre className="text-xs font-mono text-foreground whitespace-pre-wrap leading-relaxed">
                {current.after}
              </pre>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border bg-muted/30 p-4 font-mono text-xs space-y-2">
            <div className="text-xs text-muted-foreground pb-2 border-b font-semibold">
              UNIFIED TEXT DIFF
            </div>
            <div className="space-y-1">
              <div className="text-red-500 bg-red-500/10 p-2 rounded">
                - {current.before.replace(/\n/g, "\n- ")}
              </div>
              <div className="text-emerald-500 bg-emerald-500/10 p-2 rounded">
                + {current.after.replace(/\n/g, "\n+ ")}
              </div>
            </div>
          </div>
        )}

        {/* AI Synthesis & Strategic Playbook */}
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-primary tracking-wide uppercase">
            <Sparkles className="h-4 w-4" />
            Gemini Strategic Intelligence Engine
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1.5 p-3 rounded-lg bg-background/60 border border-border/50">
              <div className="font-semibold text-foreground flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-blue-500" />
                What Changed
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {current.explanation}
              </p>
            </div>

            <div className="space-y-1.5 p-3 rounded-lg bg-background/60 border border-border/50">
              <div className="font-semibold text-foreground flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                Strategic Implication
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {current.implication}
              </p>
            </div>

            <div className="space-y-1.5 p-3 rounded-lg bg-background/60 border border-emerald-500/30">
              <div className="font-semibold text-emerald-500 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Recommended Response
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {current.counterAction}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
