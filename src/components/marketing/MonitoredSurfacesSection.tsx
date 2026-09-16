"use client";

import React from "react";
import { HoverEffect } from "@/components/ui/card-hover-effect";
import {
  Tag,
  LayoutTemplate,
  Layers,
  SlidersHorizontal,
  ShieldAlert,
  FileCheck,
} from "lucide-react";

export function MonitoredSurfacesSection() {
  const surfaces = [
    {
      title: "Pricing & Packaging Pages",
      description:
        "Catch seat price cuts, tier deprecations, and hidden feature gates before a prospect quotes them in your next call. Never lose a deal to a stealth discount you didn't know about.",
      icon: <Tag className="h-5 w-5 text-emerald-600" />,
      tag: "HIGH SIGNAL",
    },
    {
      title: "Homepage & Positioning Copy",
      description:
        "Know the moment a rival repositions their ICP, rewrites their headline, or claims a new market category. Understand their strategic pivot before your next customer conversation.",
      icon: <LayoutTemplate className="h-5 w-5 text-blue-600" />,
      tag: "STRATEGIC",
    },
    {
      title: "Features & Capability Pages",
      description:
        "Get instant alerts when rivals ship native integrations, new AI capabilities, or quietly deprecate tools your shared prospects depend on. Never be caught flat-footed on product.",
      icon: <Layers className="h-5 w-5 text-purple-600" />,
      tag: "PRODUCT",
    },
    {
      title: "Changelog & Release Notes",
      description:
        "Weekly releases synthesized into structured competitor briefings. Know their shipping velocity, engineering priorities, and where they're investing — without reading every line.",
      icon: <SlidersHorizontal className="h-5 w-5 text-amber-600" />,
      tag: "VELOCITY",
    },
    {
      title: "Enterprise & Compliance Pages",
      description:
        "Monitor SAML SSO packaging moves, SOC2 and HIPAA badge additions, and security portal changes. The intelligence that decides six-figure enterprise deals.",
      icon: <ShieldAlert className="h-5 w-5 text-rose-600" />,
      tag: "DEAL BREAKER",
    },
    {
      title: "Terms & Service Agreements",
      description:
        "Surface stealth modifications to SLAs, data retention clauses, minimum commitments, and cancellation terms before your legal team or prospects get blindsided.",
      icon: <FileCheck className="h-5 w-5 text-cyan-600" />,
      tag: "LEGAL",
    },
  ];

  return (
    <section id="features" className="py-24 sm:py-32 bg-white border-t border-neutral-200/80">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center mb-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 text-xs font-mono font-semibold text-neutral-700 mb-3">
            <span>WHAT WE WATCH</span>
          </div>
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl sm:leading-tight">
            Every surface where deals are won or lost
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg">
            Motivecho watches the pages that actually move deals — pricing, packaging, compliance, and positioning — so you hear about changes before your prospects do.
          </p>
        </div>

        {/* Aceternity HoverEffect Grid */}
        <HoverEffect items={surfaces} />
      </div>
    </section>
  );
}
