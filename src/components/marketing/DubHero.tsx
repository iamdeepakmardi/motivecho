"use client";

import { useState } from "react";
import Link from "next/link";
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
  ChevronRight,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface CompetitorEvent {
  id: string;
  name: string;
  domain: string;
  avatarBg: string;
  avatarText: string;
  route: string;
  changeType: string;
  changeSummary: string;
  timeAgo: string;
  impact: "High" | "Medium";
  motive: string;
  counterScript: string;
}

const EVENTS: CompetitorEvent[] = [
  {
    id: "e1",
    name: "ScaleDB",
    domain: "scaledb.io",
    avatarBg: "bg-blue-600",
    avatarText: "SD",
    route: "/pricing",
    changeType: "Price Drop",
    changeSummary: "Pro tier cut from $49/mo to $29/mo (−40%). SAML SSO quietly moved behind enterprise sales contract.",
    timeAgo: "14m ago",
    impact: "High",
    motive: "Undercutting Supabase and Neon on entry price before Q4 budget cycles close. Locking compliance features behind enterprise to juice ACV on security-conscious accounts.",
    counterScript:
      "When a prospect mentions ScaleDB's price drop, ask: 'Does your security team require SAML SSO? Because ScaleDB just moved that behind an unpriced annual enterprise contract — you're not comparing the same tier.'",
  },
  {
    id: "e2",
    name: "VeloceHQ",
    domain: "velocehq.com",
    avatarBg: "bg-purple-600",
    avatarText: "VH",
    route: "/homepage",
    changeType: "Positioning Shift",
    changeSummary: "Hero rewritten from 'CRM for Startups' to 'Autonomous AI Sales Reps'. ICP language shifted to mid-market.",
    timeAgo: "42m ago",
    impact: "High",
    motive: "Chasing higher AI multiples by abandoning the startup segment. Expect a price increase within 60 days as they reposition upmarket.",
    counterScript:
      "If a prospect is evaluating VeloceHQ, ask: 'Are you comfortable with fully autonomous outreach to your strategic accounts? VeloceHQ just repositioned around AI agents with no human review step — that's a compliance and brand risk for enterprise deals.'",
  },
  {
    id: "e3",
    name: "SupportFlow",
    domain: "supportflow.ai",
    avatarBg: "bg-emerald-600",
    avatarText: "SF",
    route: "/features",
    changeType: "Feature Launch",
    changeSummary: "Launched native WhatsApp Cloud API + live agent escalation. No SOC2 badge on new feature page.",
    timeAgo: "2h ago",
    impact: "Medium",
    motive: "Targeting European and LATAM retail where WhatsApp is the primary support channel. Moving fast on features without waiting for compliance certification.",
    counterScript:
      "Ask the prospect: 'Is your legal team comfortable with WhatsApp data passing through a vendor without SOC2 coverage on that channel? We launched the same integration 90 days ago — already certified.'",
  },
];

export function DubHero() {
  const [activeTab, setActiveTab] = useState<number>(0);
  const [selectedEvent, setSelectedEvent] = useState<CompetitorEvent>(EVENTS[0]);
  const [copied, setCopied] = useState<boolean>(false);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="relative overflow-hidden bg-white pt-20 pb-28">
      {/* Dub.co Faint Radial Dot Grid */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] opacity-70 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 z-10">
        {/* 1. Announcement Pill */}
        <div className="flex justify-center">
          <Link
            href="/changelog"
            className="group flex divide-neutral-200 rounded-full border border-neutral-300 bg-white text-xs font-medium drop-shadow-xs transition-colors duration-75 hover:bg-neutral-50 divide-x"
          >
            <span className="py-1.5 pl-4 pr-2.5 text-neutral-800">
              Introducing Motive Intelligence 2.0
            </span>
            <span className="flex items-center gap-1.5 p-1.5 pl-2.5 text-neutral-500">
              <span>Learn more</span>
              <div className="rounded-full bg-neutral-100 p-0.5">
                <ArrowUpRight className="size-2.5 transition-transform duration-100 group-hover:-translate-y-px group-hover:translate-x-px" />
              </div>
            </span>
          </Link>
        </div>

        {/* 2. Main Display Headline */}
        <div className="mx-auto mt-6 max-w-3xl text-center">
          <h1 className="text-center font-display text-4xl font-medium tracking-tight text-neutral-900 sm:text-6xl sm:leading-[1.12] text-pretty">
            Know what your competitors changed before your next demo
          </h1>

          <p className="mt-5 text-base text-neutral-600 sm:text-xl max-w-2xl mx-auto leading-relaxed text-pretty">
            Motivecho watches your rivals&apos; pricing, packaging, and positioning around the clock. When they make a move, you get a plain-English briefing on <em>why</em> — plus a ready-to-use sales script — before your prospect brings it up.
          </p>

          {/* 3. Primary / Secondary CTAs */}
          <div className="mt-8 flex flex-row items-center justify-center gap-4">
            <Link
              href="/signup"
              className="rounded-lg border border-black bg-black px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200"
            >
              Start for free
            </Link>

            <Link
              href="/contact"
              className="rounded-lg border border-neutral-200 bg-white px-5 py-2.5 text-sm font-medium text-neutral-800 shadow-sm transition-all hover:border-neutral-400 hover:ring-4 hover:ring-neutral-200"
            >
              Get a demo
            </Link>
          </div>
        </div>

        {/* 4. The Signature Dub 3D Tabbed Dashboard Stage */}
        <div className="mt-16 max-w-5xl mx-auto">
          {/* Dub Curved Pill Tab Buttons with Color Badges */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-4" role="tablist">
            <button
              type="button"
              onClick={() => setActiveTab(0)}
              className={`group flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-all ${
                activeTab === 0
                  ? "bg-white text-neutral-900 border-neutral-300 shadow-xs"
                  : "bg-neutral-100/80 text-neutral-600 border-transparent hover:text-neutral-900"
              }`}
            >
              <span className="flex size-4 items-center justify-center rounded border border-black/5 bg-purple-500 text-white shadow-xs">
                <Sparkles className="size-2.5" />
              </span>
              <span>Why They Changed</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab(1)}
              className={`group flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-all ${
                activeTab === 1
                  ? "bg-white text-neutral-900 border-neutral-300 shadow-xs"
                  : "bg-neutral-100/80 text-neutral-600 border-transparent hover:text-neutral-900"
              }`}
            >
              <span className="flex size-4 items-center justify-center rounded border border-black/5 bg-emerald-500 text-white shadow-xs">
                <Globe className="size-2.5" />
              </span>
              <span>How We Catch It</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab(2)}
              className={`group flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-all ${
                activeTab === 2
                  ? "bg-white text-neutral-900 border-neutral-300 shadow-xs"
                  : "bg-neutral-100/80 text-neutral-600 border-transparent hover:text-neutral-900"
              }`}
            >
              <span className="flex size-4 items-center justify-center rounded border border-black/5 bg-amber-500 text-white shadow-xs">
                <ShieldCheck className="size-2.5" />
              </span>
              <span>Your Counter-Script</span>
            </button>
          </div>

          {/* Clean Light-Themed SaaS Dashboard Mockup Card */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-2xl overflow-hidden transition-all">
            {/* Dashboard Sub-Header */}
            <div className="flex items-center justify-between border-b border-neutral-200/70 bg-neutral-50/70 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-2">
                <div className="flex h-6 w-6 items-center justify-center rounded bg-black text-white font-bold text-xs">
                  M
                </div>
                <span className="text-xs font-semibold text-neutral-800">
                  Motivecho Workspace
                </span>
                <span className="text-neutral-300">/</span>
                <span className="text-xs text-neutral-500 font-mono">
                  Radar Feed
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs text-neutral-500">
                <div className="flex items-center gap-1.5 font-mono">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>2,419 NODES ACTIVE</span>
                </div>
              </div>
            </div>

            {/* Dashboard Inner Split Layout */}
            <div className="grid grid-cols-1 md:grid-cols-12 min-h-[380px]">
              {/* Left Sidebar Mock (Col-span 3) */}
              <div className="hidden md:flex md:col-span-3 border-r border-neutral-200/70 bg-neutral-50/40 p-4 flex-col justify-between text-xs">
                <div className="space-y-1">
                  <div className="px-2 py-1.5 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                    Intelligence
                  </div>
                  <button className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-900 font-medium shadow-xs">
                    <span className="flex items-center gap-2">
                      <LayoutDashboard className="h-3.5 w-3.5 text-neutral-600" />
                      Radar Feed
                    </span>
                    <span className="rounded-full bg-neutral-100 px-1.5 py-0.2 text-[10px] font-bold text-neutral-700">
                      12
                    </span>
                  </button>

                  <button className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-neutral-600 hover:bg-neutral-100/70">
                    <span className="flex items-center gap-2">
                      <Layers className="h-3.5 w-3.5 text-neutral-400" />
                      Competitors
                    </span>
                    <span className="text-[10px] text-neutral-400">14</span>
                  </button>

                  <button className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-neutral-600 hover:bg-neutral-100/70">
                    <span className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-neutral-400" />
                      Battlecards
                    </span>
                    <span className="text-[10px] text-neutral-400">8</span>
                  </button>
                </div>

                <div className="pt-4 border-t border-neutral-200/60 text-[11px] text-neutral-400">
                  Continuous Hourly Crawl
                </div>
              </div>

              {/* Main Feed Content (Col-span 9) */}
              <div className="col-span-12 md:col-span-9 p-5 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-100">
                    <div>
                      <h3 className="text-base font-semibold text-neutral-900">
                        {activeTab === 0
                          ? "Competitor Motive Briefing"
                          : activeTab === 1
                          ? "Live Crawler Feed"
                          : "Ready-to-Use Sales Script"}
                      </h3>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {activeTab === 0
                          ? "AI explains the business reason behind every pricing shift and messaging pivot"
                          : activeTab === 1
                          ? "Hourly full-page snapshots across pricing, changelogs, features, and terms pages"
                          : "Copy-paste objection scripts tailored to each competitor move — for your next call"}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {EVENTS.map((e) => (
                        <button
                          key={e.id}
                          onClick={() => setSelectedEvent(e)}
                          className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                            selectedEvent.id === e.id
                              ? "bg-neutral-900 text-white border-neutral-900"
                              : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              e.impact === "High" ? "bg-red-500" : "bg-blue-500"
                            }`}
                          />
                          <span>{e.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Active Content Body based on tab */}
                  <div className="mt-5 space-y-4">
                    {/* Event Banner */}
                    <div className="rounded-xl border border-neutral-200 bg-neutral-50/50 p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`h-7 w-7 rounded-lg ${selectedEvent.avatarBg} text-white flex items-center justify-center font-bold text-xs`}
                          >
                            {selectedEvent.avatarText}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-neutral-900 text-sm">
                                {selectedEvent.name}
                              </span>
                              <span className="text-xs font-mono text-neutral-400">
                                {selectedEvent.domain}{selectedEvent.route}
                              </span>
                            </div>
                            <span className="text-xs text-neutral-500">
                              Detected {selectedEvent.timeAgo}
                            </span>
                          </div>
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            selectedEvent.impact === "High"
                              ? "bg-red-50 text-red-700 border border-red-200"
                              : "bg-blue-50 text-blue-700 border border-blue-200"
                          }`}
                        >
                          {selectedEvent.changeType}
                        </span>
                      </div>

                      <p className="mt-3 text-xs text-neutral-700 font-medium leading-relaxed">
                        {selectedEvent.changeSummary}
                      </p>
                    </div>

                    {/* Tab 0: Motive Intelligence Focus */}
                    {activeTab === 0 && (
                      <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-4 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-800">
                           <Bot className="h-3.5 w-3.5" />
                           <span>WHY THEY DID IT</span>
                         </div>
                        <p className="text-xs text-neutral-800 leading-relaxed">
                          &ldquo;{selectedEvent.motive}&rdquo;
                        </p>
                        <div className="pt-2 flex items-center justify-between text-[11px] text-neutral-500">
                          <span>Confidence Score: 98%</span>
                          <span className="text-purple-700 font-semibold">Gemini 2.5 Reasoner</span>
                        </div>
                      </div>
                    )}

                    {/* Tab 1: Crawler Focus */}
                    {activeTab === 1 && (
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="p-3.5 rounded-lg border border-neutral-200 bg-white shadow-2xs">
                          <span className="text-neutral-400 block mb-1">Crawl Engine</span>
                          <span className="font-semibold text-neutral-800">
                            Cloudflare Headless Chromium
                          </span>
                        </div>
                        <div className="p-3.5 rounded-lg border border-neutral-200 bg-white shadow-2xs">
                          <span className="text-neutral-400 block mb-1">DOM Change Status</span>
                          <span className="font-semibold text-emerald-700">
                            Hash Mismatch (-40% line detected)
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Tab 2: Sales Battlecard Focus */}
                    {activeTab === 2 && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                             <Flame className="h-3.5 w-3.5" />
                             <span>YOUR COUNTER-SCRIPT</span>
                           </div>
                          <button
                            onClick={() => handleCopy(selectedEvent.counterScript)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-800 hover:text-black"
                          >
                            <Copy className="h-3 w-3" />
                            <span>{copied ? "Copied" : "Copy"}</span>
                          </button>
                        </div>
                        <p className="text-xs text-neutral-800 leading-relaxed bg-white p-3 rounded-md border border-amber-200/80 font-mono">
                          {`"${selectedEvent.counterScript}"`}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Card Summary */}
                <div className="pt-4 mt-4 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                   <span>Synced hourly. Always current.</span>
                  </div>
                  <Link
                    href="/signup"
                    className="font-semibold text-neutral-900 hover:text-neutral-600 inline-flex items-center gap-1"
                  >
                     <span>Add your competitor →</span>
                     <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Floating Dark Capsule Card at Stage Bottom (Matching Dub.co) */}
            <div className="border-t border-neutral-200/80 bg-neutral-100/60 p-4 sm:p-5">
              <div className="mx-auto flex flex-col md:flex-row items-center justify-between gap-4 rounded-xl bg-neutral-900 p-4 text-white shadow-xl">
                <div className="flex items-center gap-3.5">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-neutral-700 bg-neutral-800">
                    <Sparkles className="size-4 text-amber-400" />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-white">
                      {activeTab === 0
                        ? "AI Motive Decoder"
                        : activeTab === 1
                        ? "24/7 Stealth Crawler"
                        : "Instant Sales Battlecards"}
                    </h4>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      {activeTab === 0
                        ? "Explains the business intent behind every website change — not just what changed, but why."
                        : activeTab === 1
                        ? "Headless browser captures your rivals' pages every hour. No blocks. No gaps."
                        : "One-click scripts that arm your reps before the prospect even knows their vendor moved."}
                    </p>
                  </div>
                </div>
                <Link
                  href="/signup"
                  className="w-full md:w-auto shrink-0 whitespace-nowrap rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-900 transition-colors hover:bg-neutral-100 text-center"
                >
                  Start for free
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
