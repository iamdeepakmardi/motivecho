"use client";

import React from "react";
import { Check, X, Zap } from "lucide-react";
import Link from "next/link";

export function CompetitiveComparisonSection() {
  const criteria = [
    {
      feature: "Autonomous 24/7 Competitor Radar",
      motivecho: true,
      visualping: "Partial (limits apply)",
      klue: false,
      manual: false,
    },
    {
      feature: "No Alert Spam — Signal, Not Noise",
      motivecho: true,
      visualping: false,
      klue: "Manual curation",
      manual: false,
    },
    {
      feature: "AI Commercial Motive Decoding (The 'Why')",
      motivecho: true,
      visualping: false,
      klue: false,
      manual: false,
    },
    {
      feature: "Ready-to-Use Sales Objection Battlecards",
      motivecho: true,
      visualping: false,
      klue: "Paid add-on",
      manual: false,
    },
    {
      feature: "Instant Slack Webhook Dispatch (< 60s)",
      motivecho: true,
      visualping: true,
      klue: false,
      manual: false,
    },
    {
      feature: "365-Day Competitor Evolution Ledger (Full Historical Snapshots)",
      motivecho: true,
      visualping: "30-Day limit",
      klue: true,
      manual: false,
    },
    {
      feature: "Setup Time",
      motivecho: "< 2 Minutes",
      visualping: "10 Minutes",
      klue: "4 - 8 Weeks",
      manual: "Endless",
    },
    {
      feature: "Pricing Model",
      motivecho: "Free / $49 mo · $39 annual",
      visualping: "Usage per pixel",
      klue: "$15,000+ / year",
      manual: "Hundreds of hours",
    },
  ];

  return (
    <section className="py-24 sm:py-32 bg-white border-t border-neutral-200/80">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 text-xs font-mono font-semibold text-neutral-700 mb-3 border border-neutral-200">
            <Zap className="h-3.5 w-3.5 text-neutral-800" />
            <span>HONEST COMPARISON</span>
          </div>
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl sm:leading-tight">
            Klue costs $15K/yr. We start free.
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg">
            Full AI motive decoding and turnkey battlecards. Not a screenshot tool. Not a $15K/year analyst platform.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white shadow-xs">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/80">
                <th className="p-4 sm:p-5 font-semibold text-neutral-700 w-2/5">Capability</th>
                <th className="p-4 sm:p-5 font-bold text-neutral-900 bg-neutral-100/70 border-x border-neutral-200 w-1/5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span>Motivecho</span>
                  </div>
                </th>
                <th className="p-4 sm:p-5 font-semibold text-neutral-500 w-1/5">Visualping</th>
                <th className="p-4 sm:p-5 font-semibold text-neutral-500 w-1/5">Klue / Crayon</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {criteria.map((row, idx) => (
                <tr key={idx} className="hover:bg-neutral-50/50 transition-colors">
                  <td className="p-4 sm:p-5 font-medium text-neutral-800">
                    {row.feature}
                  </td>
                  <td className="p-4 sm:p-5 bg-neutral-50/40 border-x border-neutral-200 font-semibold text-neutral-900">
                    {typeof row.motivecho === "boolean" ? (
                      <div className="flex items-center gap-1.5 text-emerald-700">
                        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>Included</span>
                      </div>
                    ) : (
                      <span className="text-emerald-700 font-mono">{row.motivecho}</span>
                    )}
                  </td>
                  <td className="p-4 sm:p-5 text-neutral-600">
                    {typeof row.visualping === "boolean" ? (
                      row.visualping ? (
                        <Check className="h-4 w-4 text-neutral-500" />
                      ) : (
                        <X className="h-4 w-4 text-neutral-300" />
                      )
                    ) : (
                      <span className="text-neutral-500">{row.visualping}</span>
                    )}
                  </td>
                  <td className="p-4 sm:p-5 text-neutral-600">
                    {typeof row.klue === "boolean" ? (
                      row.klue ? (
                        <Check className="h-4 w-4 text-neutral-500" />
                      ) : (
                        <X className="h-4 w-4 text-neutral-300" />
                      )
                    ) : (
                      <span className="text-neutral-500">{row.klue}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 text-center">
          <Link
            href="/signup"
            className="text-xs font-semibold text-neutral-700 hover:text-black underline underline-offset-4"
          >
            Start free in under 2 minutes — no credit card required &rarr;
          </Link>
        </div>
      </div>
    </section>
  );
}
