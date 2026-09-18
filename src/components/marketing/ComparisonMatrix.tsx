"use client";

import { Check, X, Sparkles, Shield, Zap } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface MatrixRow {
  feature: string;
  category: string;
  motivecho: string | boolean;
  manual: string | boolean;
  scrapers: string | boolean;
}

const MATRIX_DATA: MatrixRow[] = [
  {
    feature: "AI Strategic Motive Decoding",
    category: "Intelligence",
    motivecho: "Gemini-powered strategic intent analysis",
    manual: "Manual guesswork",
    scrapers: false,
  },
  {
    feature: "Noise Reduction & False Alarm Filter",
    category: "Precision",
    motivecho: "99.4% (Strips CSS, timestamps, cookie banners)",
    manual: "0% (Pure manual fatigue)",
    scrapers: "High false positives on layout shifts",
  },
  {
    feature: "Turnkey Sales Battlecards & Scripts",
    category: "Actionability",
    motivecho: true,
    manual: false,
    scrapers: false,
  },
  {
    feature: "Cloudflare & Anti-Bot Stealth Crawling",
    category: "Infrastructure",
    motivecho: "Cloudflare Browser Rendering & Edge Crawlers",
    manual: "Manual browser visits",
    scrapers: "Frequent 403 Forbidden blocks",
  },
  {
    feature: "Automated Executive PDF Briefings",
    category: "Reporting",
    motivecho: true,
    manual: "Hours of manual spreadsheets",
    scrapers: "Raw email screenshot alerts",
  },
  {
    feature: "Historical DOM Time Machine Slider",
    category: "Analysis",
    motivecho: true,
    manual: false,
    scrapers: false,
  },
];

export function ComparisonMatrix() {
  return (
    <section className="w-full py-20 px-4 relative overflow-hidden bg-zinc-950/40">
      <div className="container max-w-6xl mx-auto relative z-10">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Sparkles className="h-3.5 w-3.5" />
            <span>HOW WE COMPARE</span>
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white">
            Why teams switch from <span className="text-indigo-400">generic scrapers</span>.
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto">
            Traditional tools send raw pixel diffs. Motivecho delivers actionable sales battlecards with zero false-alarm fatigue.
          </p>
        </div>

        {/* Comparison Table Container */}
        <div className="rounded-2xl border border-white/15 bg-zinc-950/80 backdrop-blur-xl shadow-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-zinc-900/60 text-xs font-mono">
                  <th className="p-4 sm:p-5 text-zinc-400 font-semibold w-2/5">CAPABILITY</th>
                  <th className="p-4 sm:p-5 text-emerald-400 font-bold bg-emerald-950/20 border-x border-emerald-500/30 w-1/3">
                    <div className="flex items-center gap-1.5">
                      <Zap className="h-4 w-4 text-emerald-400" />
                      <span>MOTIVECHO</span>
                    </div>
                  </th>
                  <th className="p-4 sm:p-5 text-zinc-400 font-semibold w-1/3">GENERIC SCRAPERS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs sm:text-sm">
                {MATRIX_DATA.map((row, idx) => (
                  <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                    <td className="p-4 sm:p-5 text-zinc-200 font-medium">
                      <div>{row.feature}</div>
                      <span className="text-[10px] font-mono text-zinc-500 uppercase">{row.category}</span>
                    </td>

                    {/* Motivecho Column */}
                    <td className="p-4 sm:p-5 bg-emerald-950/15 border-x border-emerald-500/20 text-emerald-300 font-medium">
                      {typeof row.motivecho === "boolean" ? (
                        <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
                          <Check className="h-4 w-4" />
                          <span>Included</span>
                        </div>
                      ) : (
                        <div className="flex items-start gap-1.5">
                          <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{row.motivecho}</span>
                        </div>
                      )}
                    </td>

                    {/* Generic Scrapers Column */}
                    <td className="p-4 sm:p-5 text-zinc-400">
                      {typeof row.scrapers === "boolean" ? (
                        row.scrapers ? (
                          <div className="flex items-center gap-1.5 text-zinc-300">
                            <Check className="h-4 w-4" />
                            <span>Basic</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-zinc-500">
                            <X className="h-4 w-4 text-red-500/60" />
                            <span>No</span>
                          </div>
                        )
                      ) : (
                        <span>{row.scrapers}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Footer Table CTA */}
          <div className="p-5 border-t border-white/10 bg-zinc-900/40 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-zinc-400">
              Ready to replace noisy screenshot alerts with autonomous battlecards?
            </div>
            <Button asChild size="sm" className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs">
              <Link href="/signup">
                Start Monitoring Free
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
