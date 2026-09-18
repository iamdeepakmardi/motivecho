"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ContainerScroll } from "@/components/ui/container-scroll-animation";
import {
  ArrowRight,
  ArrowUpRight,
  Globe,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Copy,
  ExternalLink,
  Bot,
  Flame,
  LayoutDashboard,
  Layers,
  FileText,
  Activity,
  Tag,
  Zap,
} from "lucide-react";

export function AceternityHeroSection() {
  const [selectedEvent, setSelectedEvent] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  const events = [
    {
      name: "ScaleDB",
      domain: "scaledb.io",
      route: "/pricing",
      changeType: "Pricing Pivot",
      changeSummary: "Pro tier reduced from $49/mo to $29/mo (-40%). SAML moved to Enterprise tier.",
      timeAgo: "14m ago",
      impact: "High",
      motive: "Aggressive move to undercut Supabase and Neon before Q4 procurement budgets close.",
      counterScript:
        "Acknowledge ScaleDB's raw price drop, but highlight that their SLA remains 99.5% with no automated multi-region failover. Our enterprise resilience saves 5x in operational downtime.",
    },
    {
      name: "VeloceHQ",
      domain: "velocehq.com",
      route: "/",
      changeType: "Positioning Shift",
      changeSummary: "Hero headline changed from 'Fast CRM for Startups' to 'Autonomous AI Sales Reps'.",
      timeAgo: "42m ago",
      impact: "High",
      motive: "Repositioning from traditional database software into high-multiple AI Agent category.",
      counterScript:
        "Emphasize that our platform keeps human oversight in the driver seat, eliminating the risk of unvetted AI hallucinations being sent to strategic accounts.",
    },
    {
      name: "SupportFlow",
      domain: "supportflow.ai",
      route: "/features",
      changeType: "Feature Drop",
      changeSummary: "Launched native WhatsApp Cloud API integration & live agent escalation.",
      timeAgo: "2h ago",
      impact: "Medium",
      motive: "Expanding into LATAM and European e-commerce markets where WhatsApp dominates email.",
      counterScript:
        "Remind the prospect that we already provide omnichannel routing across Slack, Email, and WhatsApp with full SOC2 Type II compliance out of the box.",
    },
  ];

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col overflow-hidden bg-white">
      <ContainerScroll
        titleComponent={
          <div className="space-y-4">
            <div className="flex justify-center">
              <Link
                href="/changelog"
                className="group flex divide-neutral-200 rounded-full border border-neutral-300 bg-white text-xs font-medium drop-shadow-xs transition-colors duration-75 hover:bg-neutral-50 divide-x"
              >
                <span className="py-1.5 pl-4 pr-2.5 text-neutral-800">
                  Continuous Motive Intelligence 2.0
                </span>
                <span className="flex items-center gap-1.5 p-1.5 pl-2.5 text-neutral-500">
                  <span>Explore What&apos;s New</span>
                  <div className="rounded-full bg-neutral-100 p-0.5">
                    <ArrowUpRight className="size-2.5 transition-transform duration-100 group-hover:-translate-y-px group-hover:translate-x-px" />
                  </div>
                </span>
              </Link>
            </div>

            <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-[-0.035em] text-neutral-900 leading-[1.08] text-balance">
              Never be blindsided by a <br className="hidden sm:inline" />
              <span>competitor move again.</span>
            </h1>

            <p className="text-base sm:text-lg lg:text-xl text-neutral-600 max-w-2xl mx-auto leading-relaxed pt-3 text-pretty font-normal">
              Motivecho continuously scans competitor pricing shifts, positioning pivots, and secret feature rollouts, vectorizing motives into turnkey sales battlecards.
            </p>

            <div className="pt-4 flex flex-row items-center justify-center gap-4">
              <Link
                href="/signup"
                className="rounded-lg border border-black bg-black px-6 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200"
              >
                Start for free
              </Link>

              <Link
                href="#diff-engine"
                className="rounded-lg border border-neutral-200 bg-white px-6 py-2.5 text-sm font-medium text-neutral-800 shadow-sm transition-all hover:border-neutral-400 hover:ring-4 hover:ring-neutral-200"
              >
                Explore Live Diff Engine
              </Link>
            </div>
          </div>
        }
      >
        {/* Inside Aceternity 3D Card: Real Motivecho Product Interface */}
        <div className="h-full w-full bg-white flex flex-col justify-between overflow-hidden">
          {/* Top Bar Telemetry */}
          <div className="flex items-center justify-between border-b border-neutral-200/80 bg-neutral-50/80 px-4 py-2.5 sm:px-6">
            <div className="flex items-center gap-2 text-xs">
              <div className="flex h-6 w-6 items-center justify-center rounded bg-black text-white font-bold text-[11px]">
                M
              </div>
              <span className="font-semibold text-neutral-900">Motivecho Intelligence Ledger</span>
              <span className="text-neutral-300">/</span>
              <span className="text-neutral-500 font-mono text-[11px]">Live Stream</span>
            </div>

            <div className="flex items-center gap-3 text-xs text-neutral-500">
              <div className="flex items-center gap-1.5 font-mono text-[11px]">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>COMMERCIAL RADAR ACTIVE</span>
              </div>
            </div>
          </div>

          {/* Metric Bar */}
          <div className="grid grid-cols-3 gap-3 p-4 sm:p-5 border-b border-neutral-100 bg-neutral-50/30">
            <div className="p-3 rounded-xl border border-neutral-200/80 bg-white shadow-2xs">
              <div className="text-[11px] font-mono text-neutral-400 uppercase">Monitored Domains</div>
              <div className="text-lg font-bold text-neutral-900 mt-0.5">14 Active</div>
            </div>
            <div className="p-3 rounded-xl border border-neutral-200/80 bg-white shadow-2xs">
              <div className="text-[11px] font-mono text-neutral-400 uppercase">Detected Shifts (7d)</div>
              <div className="text-lg font-bold text-neutral-900 mt-0.5">28 Changes</div>
            </div>
            <div className="p-3 rounded-xl border border-neutral-200/80 bg-white shadow-2xs">
              <div className="text-[11px] font-mono text-neutral-400 uppercase">Turnkey Battlecards</div>
              <div className="text-lg font-bold text-emerald-700 mt-0.5">12 Ready</div>
            </div>
          </div>

          {/* Change Feed & Live Event Detail */}
          <div className="p-4 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
            <div>
              {/* Event Switcher Tabs */}
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
                  Recent Movements:
                </span>
                {events.map((e, idx) => (
                  <button
                    key={e.name}
                    onClick={() => setSelectedEvent(idx)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                      selectedEvent === idx
                        ? "bg-neutral-900 text-white border-neutral-900"
                        : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300"
                    }`}
                  >
                    {e.name}
                  </button>
                ))}
              </div>

              {/* Active Event Card */}
              <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-neutral-900 text-sm">
                      {events[selectedEvent].name}
                    </span>
                    <span className="text-xs font-mono text-neutral-400">
                      {events[selectedEvent].domain}{events[selectedEvent].route}
                    </span>
                    <span className="text-xs text-neutral-400">· {events[selectedEvent].timeAgo}</span>
                  </div>

                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      events[selectedEvent].impact === "High"
                        ? "bg-red-50 text-red-700 border border-red-200"
                        : "bg-blue-50 text-blue-700 border border-blue-200"
                    }`}
                  >
                    {events[selectedEvent].changeType}
                  </span>
                </div>

                <p className="mt-2 text-xs text-neutral-700 font-medium">
                  {events[selectedEvent].changeSummary}
                </p>
              </div>

              {/* Decoded Motive Box */}
              <div className="mt-3 rounded-xl border border-purple-200 bg-purple-50/40 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-purple-800">
                  <div className="flex items-center gap-1.5">
                    <Bot className="h-3.5 w-3.5" />
                    <span>DECODED STRATEGIC MOTIVE</span>
                  </div>
                  <span className="text-[10px] text-purple-600 font-mono">Executive Motive Core</span>
                </div>
                <p className="text-xs text-neutral-800 leading-relaxed">
                  &ldquo;{events[selectedEvent].motive}&rdquo;
                </p>
              </div>

              {/* Sales Battlecard Counter-Script */}
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-amber-800">
                  <div className="flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5" />
                    <span>SALES OBJECTION COUNTER-SCRIPT</span>
                  </div>
                  <button
                    onClick={() => handleCopy(events[selectedEvent].counterScript)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-800 hover:text-black"
                  >
                    <Copy className="h-3 w-3" />
                    <span>{copied ? "Copied" : "Copy"}</span>
                  </button>
                </div>
                <p className="text-xs text-neutral-800 leading-relaxed bg-white p-2.5 rounded border border-amber-200/80 font-mono">
                  {`"${events[selectedEvent].counterScript}"`}
                </p>
              </div>
            </div>

            {/* Bottom Status Bar */}
            <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Autonomous 24/7 competitor surveillance synchronized</span>
              </div>
              <Link href="/app" className="font-semibold text-neutral-900 hover:underline inline-flex items-center gap-1">
                <span>Open in App</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>
      </ContainerScroll>
    </div>
  );
}
