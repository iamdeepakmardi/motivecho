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
  Zap,
  FileCode,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { toast } from "sonner";
import { ImageDiffSlider } from "@/components/dashboard/ImageDiffSlider";

interface ChangeDetailProps {
  change: {
    id: string;
    title: string;
    category: string;
    impact: string;
    diffSummary: string | null;
    addedLines: any;
    removedLines: any;
    isSilent?: boolean;
    relevanceScore?: number | null;
    relevanceReason?: string | null;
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

            {change.isSilent ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  Quiet Vault Capture
                </span>
                <span className="text-neutral-500">
                  Logged in historical Vault without firing notification alerts
                  {change.relevanceScore !== undefined &&
                  change.relevanceScore !== null
                    ? ` (Relevance: ${change.relevanceScore}/100)`
                    : ""}
                  {change.relevanceReason
                    ? ` — ${change.relevanceReason}`
                    : "."}
                </span>
              </div>
            ) : change.relevanceScore !== undefined &&
              change.relevanceScore !== null ? (
              <div className="mt-3 flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  High Relevance ({change.relevanceScore}/100)
                </span>
                {change.relevanceReason && (
                  <span className="text-neutral-500">
                    {change.relevanceReason}
                  </span>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {/* 1. Visual Screenshot Evidence & Interactive Comparison Slider */}
        <ImageDiffSlider
          beforeSnapshot={change.previousSnapshot}
          afterSnapshot={change.currentSnapshot}
          title={change.title}
        />

        {/* 2. Extracted Content Changes & Text Diff Evidence */}
        {((Array.isArray(change.addedLines) && change.addedLines.length > 0) ||
          (Array.isArray(change.removedLines) &&
            change.removedLines.length > 0)) && (
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2">
                <FileCode className="h-4 w-4 text-neutral-600" />
                <h3 className="font-display font-bold text-sm text-neutral-900">
                  Extracted Content Changes & Text Diff
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono">
                {Array.isArray(change.addedLines) &&
                  change.addedLines.length > 0 && (
                    <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded font-bold">
                      +{change.addedLines.length} additions
                    </span>
                  )}
                {Array.isArray(change.removedLines) &&
                  change.removedLines.length > 0 && (
                    <span className="text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded font-bold">
                      -{change.removedLines.length} removals
                    </span>
                  )}
              </div>
            </div>

            <div className="space-y-1.5 font-mono text-xs max-h-72 overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-950 p-4">
              {Array.isArray(change.removedLines) &&
                change.removedLines.map((line: string, i: number) => (
                  <div
                    key={`rem-${i}`}
                    className="text-red-400 bg-red-950/40 px-2.5 py-1 rounded flex items-start gap-2"
                  >
                    <span className="text-red-500 font-bold select-none">-</span>
                    <span className="break-words">{line}</span>
                  </div>
                ))}
              {Array.isArray(change.addedLines) &&
                change.addedLines.map((line: string, i: number) => (
                  <div
                    key={`add-${i}`}
                    className="text-emerald-400 bg-emerald-950/40 px-2.5 py-1 rounded flex items-start gap-2"
                  >
                    <span className="text-emerald-500 font-bold select-none">+</span>
                    <span className="break-words">{line}</span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* 3. Strategic AI Analysis & Executive Summary */}
        {!analysis ? (
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-8 text-center space-y-3">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <Sparkles className="h-5 w-5" />
            </div>
            <h3 className="font-display font-bold text-base text-neutral-900">
              Decode Strategic Motive & Executive Summary
            </h3>
            <p className="text-xs text-neutral-600 max-w-md mx-auto">
              Run Google Gemini 2.0 Flash to generate a concise executive
              summary of what changed on {change.domain.name}, why this move
              matters, and talking points for your sales team.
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
                  <span>Generate Executive Summary & Battlecard</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Decoded Motive & Strategic Importance Card */}
            <div className="rounded-2xl border border-purple-200 bg-purple-50/40 p-6 shadow-2xs space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-purple-900 uppercase tracking-wider">
                <Sparkles className="h-4 w-4 text-purple-600" />
                <span>🧠 Strategic Motive (Why They Moved)</span>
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
      </main>
    </>
  );
}
