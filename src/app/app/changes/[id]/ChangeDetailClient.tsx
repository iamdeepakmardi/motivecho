"use client";

import { useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/dashboard/AppHeader";
import {
  ArrowLeft,
  Sparkles,
  Flame,
  ShieldAlert,
  Loader2,
  ExternalLink,
  Check,
  Zap,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { toast } from "sonner";

interface ChangeDetailProps {
  change: {
    id: string;
    title: string;
    category: string;
    impact: string;
    diffSummary: string | null;
    addedLines: any;
    removedLines: any;
    detectedAt: Date;
    domain: {
      id: string;
      name: string;
      canonicalDomain: string;
    };
    page: {
      url: string;
      pageType: string;
    };
    previousSnapshot: {
      screenshotUrl: string | null;
      createdAt: Date;
    } | null;
    currentSnapshot: {
      screenshotUrl: string | null;
      createdAt: Date;
    };
    userAnalysis: {
      threatScore: number | null;
      motiveDecoded: string | null;
      salesCounterScript: string | null;
      counterMove: string | null;
      aiExplanation: string | null;
      whyItMatters: string | null;
      recommendedAction: string | null;
    } | null;
  };
}

export function ChangeDetailClient({ change }: ChangeDetailProps) {
  const [analysis, setAnalysis] = useState(change.userAnalysis);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);

  const added = (change.addedLines as string[]) || [];
  const removed = (change.removedLines as string[]) || [];

  const handleGenerateAnalysis = async () => {
    setLoadingAnalysis(true);
    try {
      const res = await fetch(`/api/changes/${change.id}/analyze`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Analysis failed");
      }
      setAnalysis(data.analysis);
      toast.success("Motive & sales battlecard generated!");
    } catch (err: any) {
      toast.error(err.message || "Failed to generate analysis");
    } finally {
      setLoadingAnalysis(false);
    }
  };

  const threatScore = analysis?.threatScore;
  const isHigh = change.impact === "high" || (threatScore && threatScore > 75);

  return (
    <>
      <AppHeader title="Change Intelligence & Battlecard" />

      <main className="p-6 sm:p-8 space-y-8 max-w-5xl">
        <Link
          href="/app/changes"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to changes feed</span>
        </Link>

        {/* Change Headline Card */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs text-neutral-900 bg-neutral-100 px-3 py-1 rounded-md">
                {change.domain.name}
              </span>
              <span className="text-neutral-300">&bull;</span>
              <span className="text-xs font-mono font-semibold text-neutral-600 uppercase">
                {change.category}
              </span>
              <span className="text-neutral-300">&bull;</span>
              <span className="text-xs text-neutral-500">
                Detected on {formatDate(change.detectedAt)}
              </span>
            </div>

            {threatScore ? (
              <span
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${
                  isHigh
                    ? "bg-red-50 text-red-700 border border-red-200"
                    : "bg-blue-50 text-blue-700 border border-blue-200"
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                THREAT SCORE {threatScore}/100
              </span>
            ) : (
              <span className="text-xs font-bold text-neutral-700 capitalize">
                {change.impact} Impact
              </span>
            )}
          </div>

          <div>
            <h2 className="font-display font-bold text-xl text-neutral-900">
              {change.title}
            </h2>
            <div className="mt-2 flex items-center gap-2 text-xs text-neutral-500 font-mono">
              <span>Target URL:</span>
              <a
                href={change.page.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-neutral-900 hover:underline flex items-center gap-1"
              >
                <span>{change.page.url}</span>
                <ExternalLink className="h-3 w-3 text-neutral-400" />
              </a>
            </div>
          </div>
        </div>

        {/* Strategic Analysis & Sales Battlecard */}
        {!analysis ? (
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-8 text-center space-y-3">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <Sparkles className="h-5 w-5" />
            </div>
            <h3 className="font-display font-bold text-base text-neutral-900">
              Decode Strategic Motive & Sales Talking Points
            </h3>
            <p className="text-xs text-neutral-600 max-w-md mx-auto">
              Run Google Gemini 2.0 Flash to analyze why {change.domain.name} made this move and arm your sales reps with counter-arguments.
            </p>
            <button
              onClick={handleGenerateAnalysis}
              disabled={loadingAnalysis}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-black bg-black px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 disabled:opacity-50 transition-all cursor-pointer"
            >
              {loadingAnalysis ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Analyzing Strategic Motive...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Generate Battlecard & Counter-Script</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Decoded Motive Card */}
            <div className="rounded-2xl border border-purple-200 bg-purple-50/40 p-6 shadow-2xs space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-purple-900 uppercase tracking-wider">
                <Sparkles className="h-4 w-4 text-purple-600" />
                <span>🧠 Motive Decoded (Why They Moved)</span>
              </div>
              <p className="text-xs sm:text-sm text-neutral-900 leading-relaxed font-normal">
                {analysis.motiveDecoded}
              </p>

              {analysis.whyItMatters && (
                <div className="pt-3 border-t border-purple-200/60">
                  <p className="text-[11px] font-bold text-purple-900 uppercase mb-1">
                    Why It Matters
                  </p>
                  <p className="text-xs text-neutral-700 leading-relaxed">
                    {analysis.whyItMatters}
                  </p>
                </div>
              )}
            </div>

            {/* Sales Counter-Script Battlecard */}
            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-6 shadow-2xs space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900 uppercase tracking-wider">
                <Flame className="h-4 w-4 text-amber-600" />
                <span>🎯 Sales Objection Counter-Script</span>
              </div>
              <p className="text-xs sm:text-sm text-neutral-900 leading-relaxed font-medium bg-white/70 p-4 rounded-xl border border-amber-200/60">
                &ldquo;{analysis.salesCounterScript}&rdquo;
              </p>

              {(analysis.counterMove || analysis.recommendedAction) && (
                <div className="pt-3 border-t border-amber-200/60">
                  <p className="text-[11px] font-bold text-amber-900 uppercase mb-1 flex items-center gap-1">
                    <Zap className="h-3 w-3 text-amber-600" />
                    Recommended Counter-Action
                  </p>
                  <p className="text-xs text-neutral-700 leading-relaxed">
                    {analysis.counterMove || analysis.recommendedAction}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Verified Text Diff */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden shadow-2xs">
          <div className="px-6 py-4 border-b border-neutral-100 bg-neutral-50/50 flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-neutral-900">
              Verified HTML & Content Diff
            </h3>
            <span className="text-xs text-neutral-400 font-mono">
              +{added.length} / -{removed.length} lines
            </span>
          </div>

          <div className="p-6 space-y-2 font-mono text-xs">
            {removed.map((line, i) => (
              <div
                key={`rem-${i}`}
                className="flex items-start gap-2 bg-red-50 text-red-700 p-2 rounded border border-red-100"
              >
                <span className="font-bold text-red-400 select-none">-</span>
                <span className="break-all">{line}</span>
              </div>
            ))}
            {added.map((line, i) => (
              <div
                key={`add-${i}`}
                className="flex items-start gap-2 bg-emerald-50 text-emerald-800 p-2 rounded border border-emerald-200"
              >
                <span className="font-bold text-emerald-500 select-none">+</span>
                <span className="break-all">{line}</span>
              </div>
            ))}
            {added.length === 0 && removed.length === 0 && (
              <p className="text-neutral-500 italic">No raw line additions or removals recorded.</p>
            )}
          </div>
        </div>

        {/* Screenshot Evidence If Available */}
        {change.currentSnapshot.screenshotUrl && (
          <div className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden shadow-2xs space-y-3 p-6">
            <h3 className="font-display font-bold text-sm text-neutral-900">
              Visual Screenshot Evidence
            </h3>
            <div className="rounded-xl border border-neutral-200 overflow-hidden max-h-[600px] overflow-y-auto">
              <img
                src={change.currentSnapshot.screenshotUrl}
                alt="Captured webpage screenshot"
                className="w-full object-top"
              />
            </div>
          </div>
        )}
      </main>
    </>
  );
}
