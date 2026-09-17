"use client";

import React from "react";
import { Timeline } from "@/components/ui/timeline";
import {
  Globe,
  SlidersHorizontal,
  Bot,
  Flame,
  CheckCircle2,
  ShieldCheck,
  Zap,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import Link from "next/link";

export function AceternityTimelineSection() {
  const data = [
    {
      title: "01. Autonomous Reconnaissance",
      content: (
        <div className="space-y-4">
          <p className="text-sm text-neutral-600 leading-relaxed">
            Continuous 24/7 scanning across competitor digital touchpoints. Our
            multi-region surveillance system renders complex single-page apps,
            dynamic pricing calculators, and enterprise packaging tables with
            human-fidelity accuracy.
          </p>

          <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 font-mono text-xs text-neutral-700 space-y-2">
            <div className="flex items-center justify-between text-neutral-500 border-b border-neutral-200 pb-2">
              <span className="flex items-center gap-1.5 font-semibold text-neutral-800">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>SURVEILLANCE RADAR ACTIVE</span>
              </span>
              <span className="text-[11px] text-emerald-700 font-semibold">
                24/7 AUTOMATED CYCLE
              </span>
            </div>
            <div className="text-[11px] space-y-1">
              <div>&gt; Monitored Target: https://rivalcorp.com/pricing</div>
              <div>&gt; Emulating Desktop Viewport: 1440x900 @ 2x Retina</div>
              <div>
                &gt; Regional Verification: US-East &amp; EU-West Verified
              </div>
              <div className="text-emerald-700 font-semibold">
                &gt; High-resolution DOM &amp; visual snapshot ledger committed.
              </div>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: "02. Commercial Delta Isolation",
      content: (
        <div className="space-y-4">
          <p className="text-sm text-neutral-600 leading-relaxed">
            Motivecho isolates commercial mutations against your verified
            baseline. Proprietary noise suppression filters out dynamic session
            tokens, randomized analytics tags, and cookie banners, alerting you
            exclusively to revenue-impacting business moves.
          </p>

          <div className="rounded-xl border border-neutral-200 bg-white p-4 text-xs font-mono space-y-2 shadow-2xs">
            <div className="text-neutral-400 uppercase text-[10px] tracking-wider font-semibold">
              Commercial Packaging Delta Isolated
            </div>
            <div className="p-2.5 rounded bg-red-50 text-red-700 border border-red-200 flex items-center justify-between">
              <span>
                - &lt;span class=&quot;price-val&quot;&gt;$49&lt;/span&gt;
              </span>
              <span className="text-[10px] text-red-500 font-sans">
                Yesterday
              </span>
            </div>
            <div className="p-2.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-between">
              <span>
                + &lt;span class=&quot;price-val&quot;&gt;$29&lt;/span&gt;
                (-40%)
              </span>
              <span className="text-[10px] text-emerald-600 font-sans">
                Today
              </span>
            </div>
            <div className="p-2.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
              <span>
                - &lt;div id=&quot;feature-saml&quot;&gt;SAML SSO
                Included&lt;/div&gt; (Quietly Gated to Enterprise)
              </span>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: "03. Strategic Motive Synthesis",
      content: (
        <div className="space-y-4">
          <p className="text-sm text-neutral-600 leading-relaxed">
            Instead of forwarding raw code or meaningless alerts to your inbox,
            Motivecho decodes the competitor&apos;s commercial motive: What
            market are they attacking? Why did they cut entry pricing? Where are
            their hidden trade-offs?
          </p>

          <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-purple-900">
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-purple-700" />
                <span>EXECUTIVE MOTIVE ANALYSIS</span>
              </span>
              <span className="text-[10px] font-mono bg-purple-200/80 text-purple-900 px-2 py-0.5 rounded">
                Threat Score: 87/100
              </span>
            </div>
            <p className="text-xs text-neutral-800 leading-relaxed italic font-serif bg-white p-3 rounded-lg border border-purple-200/80">
              &ldquo;ScaleDB is executing a land-and-expand push to undercut
              mid-market alternatives. While the headline price drops to $29,
              security features (SAML SSO) have been shifted exclusively to
              their unpriced Enterprise tier to force contract renegotiations on
              large accounts.&rdquo;
            </p>
          </div>
        </div>
      ),
    },
    {
      title: "04. Revenue Team Weaponization",
      content: (
        <div className="space-y-4">
          <p className="text-sm text-neutral-600 leading-relaxed">
            Within 60 seconds of verified detection, Motivecho delivers turnkey
            sales battlecards with objection-handling scripts, landmine
            questions, and displacement counter-tactics straight to your
            team&apos;s Slack.
          </p>

          <div className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-neutral-900">
              <div className="flex items-center gap-2">
                <div className="h-5 w-5 rounded bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold">
                  #
                </div>
                <span>Slack Alert: #sales-enablement</span>
              </div>
              <span className="text-[10px] font-mono text-neutral-400">
                INSTANT DISPATCH (&lt; 60s)
              </span>
            </div>

            <div className="bg-amber-50/80 border border-amber-200 rounded-lg p-3 text-xs text-amber-950 font-mono leading-relaxed">
              &ldquo;Trap Question: When prospects bring up ScaleDB&apos;s $29
              pricing, ask: Are you planning on requiring SAML SSO or SOC2
              compliance? Because ScaleDB just quietly removed SAML from their
              Pro tier this morning.&rdquo;
            </div>

            <div className="flex items-center gap-2 text-xs text-neutral-500 pt-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Pushed directly to your Slack channel in real time</span>
            </div>
          </div>
        </div>
      ),
    },
  ];

  return (
    <section
      id="workflow"
      className="py-24 sm:py-32 bg-white border-t border-neutral-200/80"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center mb-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 text-xs font-mono font-semibold text-neutral-700 mb-3 border border-neutral-200">
            <Zap className="h-3.5 w-3.5 text-blue-600" />
            <span>CONTINUOUS INTELLIGENCE LIFECYCLE</span>
          </div>
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl sm:leading-tight">
            From competitor tweak to closed-won deal
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg">
            See how Motivecho transforms raw website mutations into instant
            revenue defense without your team lifting a finger.
          </p>
        </div>

        {/* Aceternity Timeline */}
        <Timeline data={data} />
      </div>
    </section>
  );
}
