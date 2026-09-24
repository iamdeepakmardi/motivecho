"use client";

import { useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/dashboard/AppHeader";
import { Flame, ShieldAlert, ArrowRight, Filter } from "lucide-react";
import { formatDate, formatRelativeTime } from "@/lib/utils";

interface ChangesProps {
  changes: Array<{
    id: string;
    title: string;
    category: string;
    impact: string;
    diffSummary: string | null;
    isSilent?: boolean;
    relevanceScore?: number | null;
    detectedAt: Date;
    domain: {
      id: string;
      name: string;
      canonicalDomain: string;
    };
    userAnalyses: Array<{
      threatScore: number | null;
      motiveDecoded: string | null;
      salesCounterScript: string | null;
    }>;
  }>;
}

export function ChangesClient({ changes }: ChangesProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedImpact, setSelectedImpact] = useState<string>("all");

  const filteredChanges = changes.filter((c) => {
    if (selectedCategory !== "all" && c.category !== selectedCategory) {
      return false;
    }
    if (selectedImpact !== "all" && c.impact !== selectedImpact) {
      return false;
    }
    return true;
  });

  return (
    <>
      <AppHeader title="Detected Changes & Battlecards" />

      <main className="p-6 sm:p-8 space-y-6 max-w-5xl">
        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border border-neutral-200/80 bg-white shadow-2xs">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-neutral-400" />
            <span className="text-xs font-semibold text-neutral-700 uppercase tracking-wider">
              Category:
            </span>
            {["all", "pricing", "product", "messaging"].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-neutral-900 text-white"
                    : "bg-neutral-100 text-neutral-600 hover:text-neutral-900"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-neutral-700 uppercase tracking-wider">
              Impact:
            </span>
            {["all", "high", "medium", "low"].map((imp) => (
              <button
                key={imp}
                onClick={() => setSelectedImpact(imp)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-all cursor-pointer ${
                  selectedImpact === imp
                    ? "bg-neutral-900 text-white"
                    : "bg-neutral-100 text-neutral-600 hover:text-neutral-900"
                }`}
              >
                {imp}
              </button>
            ))}
          </div>
        </div>

        {/* Change Feed */}
        {filteredChanges.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-12 text-center text-neutral-500 text-xs">
            No changes match your selected filters.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredChanges.map((change) => {
              const analysis = change.userAnalyses[0];
              const threatScore = analysis?.threatScore;
              const isHigh =
                change.impact === "high" || (threatScore && threatScore > 75);

              return (
                <div
                  key={change.id}
                  className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs hover:shadow-md transition-all space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-neutral-900 bg-neutral-100 px-2.5 py-0.5 rounded-md">
                        {change.domain.name}
                      </span>
                      <span className="text-neutral-300">&bull;</span>
                      <span className="text-xs font-mono text-neutral-500 uppercase">
                        {change.category}
                      </span>
                      <span className="text-neutral-300">&bull;</span>
                      <span className="text-xs text-neutral-400">
                        {formatRelativeTime(change.detectedAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {change.isSilent ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          Vault Only
                        </span>
                      ) : null}

                      {threatScore ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            isHigh
                              ? "bg-red-50 text-red-700 border border-red-200"
                              : "bg-blue-50 text-blue-700 border border-blue-200"
                          }`}
                        >
                          <ShieldAlert className="h-3 w-3" />
                          Threat: {threatScore}/100
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-neutral-500 capitalize">
                          {change.impact} Impact
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold text-base text-neutral-900 mb-1.5">
                      {change.title}
                    </h4>
                    <p className="text-xs sm:text-sm text-neutral-600 line-clamp-2 leading-relaxed">
                      {change.diffSummary ||
                        "Modified competitor page content detected."}
                    </p>
                  </div>

                  {analysis?.motiveDecoded && (
                    <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-4 text-xs text-neutral-800 space-y-1">
                      <p className="font-bold text-purple-900 text-[10px] uppercase tracking-wider">
                        🧠 Motive Decoded
                      </p>
                      <p className="line-clamp-2 leading-relaxed">
                        {analysis.motiveDecoded}
                      </p>
                    </div>
                  )}

                  <div className="pt-3 border-t border-neutral-100 flex items-center justify-between">
                    <span className="text-xs text-neutral-400">
                      Detected on {formatDate(change.detectedAt)}
                    </span>
                    <Link
                      href={`/app/changes/${change.id}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-neutral-900 hover:text-purple-700 transition-colors"
                    >
                      <span>Inspect Motive & Sales Script</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
