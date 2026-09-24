"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/dashboard/AppHeader";
import { AddCompetitorModal } from "@/components/dashboard/AddCompetitorModal";
import {
  Users,
  Flame,
  ShieldAlert,
  ArrowRight,
  ExternalLink,
  Plus,
  Sparkles,
} from "lucide-react";
import { formatDate, formatRelativeTime } from "@/lib/utils";
import { toast } from "sonner";

interface OverviewProps {
  userPlan: string;
  trackedCount: number;
  maxAllowed: number;
  recentChangesCount: number;
  highThreatCount: number;
  recentChanges: Array<{
    id: string;
    title: string;
    category: string;
    impact: string;
    diffSummary: string | null;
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
  trackedDomains: Array<{
    id: string;
    domain: {
      id: string;
      name: string;
      canonicalDomain: string;
      crawlStatus: string;
      lastCrawledAt: Date | null;
      pages: Array<{
        pageType: string;
      }>;
    };
  }>;
}

export function OverviewClient({
  userPlan,
  trackedCount,
  maxAllowed,
  recentChangesCount,
  highThreatCount,
  recentChanges,
  trackedDomains,
}: OverviewProps) {
  const router = useRouter();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const pending = localStorage.getItem("pending_radar_enrollment");
    if (!pending) return;

    let parsed: any = null;
    try {
      parsed = JSON.parse(pending);
    } catch {
      localStorage.removeItem("pending_radar_enrollment");
      return;
    }

    let isCancelled = false;
    let toastId: string | number | undefined;

    async function attemptEnrollment(retriesLeft = 4, delayMs = 1500) {
      if (isCancelled) return;

      try {
        const res = await fetch("/api/domains/add", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ domains: parsed }),
        });

        if (res.ok) {
          localStorage.removeItem("pending_radar_enrollment");
          if (toastId) toast.dismiss(toastId);
          const data = await res.json().catch(() => ({}));
          toast.success(
            data.message ||
              "Competitor radar activated! Autonomous crawling initiated.",
            {
              icon: <Sparkles className="h-4 w-4 text-purple-600" />,
              duration: 6000,
            },
          );
          router.refresh();
          return;
        }

        const data = await res.json().catch(() => ({}));
        // If subscription webhook is still propagating, retry with progressive delay
        if (
          (res.status === 403 || data?.code === "SUBSCRIPTION_REQUIRED") &&
          retriesLeft > 0
        ) {
          if (!toastId) {
            toastId = toast.loading(
              "Confirming Pro subscription and activating radar...",
              {
                duration: 12000,
              },
            );
          }
          setTimeout(() => {
            if (!isCancelled) {
              attemptEnrollment(retriesLeft - 1, delayMs + 1000);
            }
          }, delayMs);
          return;
        }

        if (toastId) toast.dismiss(toastId);
        if (retriesLeft <= 0) {
          localStorage.removeItem("pending_radar_enrollment");
        }
        if (data?.error) {
          toast.error(data.error);
        }
      } catch {
        if (retriesLeft > 0) {
          setTimeout(() => {
            if (!isCancelled) {
              attemptEnrollment(retriesLeft - 1, delayMs + 1000);
            }
          }, delayMs);
        } else {
          localStorage.removeItem("pending_radar_enrollment");
          if (toastId) toast.dismiss(toastId);
        }
      }
    }

    if (Array.isArray(parsed) && parsed.length > 0) {
      attemptEnrollment();
    } else {
      localStorage.removeItem("pending_radar_enrollment");
    }

    return () => {
      isCancelled = true;
      if (toastId) toast.dismiss(toastId);
    };
  }, [router]);

  return (
    <>
      <AppHeader
        title="Intelligence Radar Overview"
        onOpenAddModal={() => setIsAddModalOpen(true)}
      />

      <main className="p-6 sm:p-8 space-y-8 max-w-6xl">
        {/* Metric Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {/* Card 1: Tracked Competitors */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                Tracked Competitors
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display text-3xl font-extrabold text-neutral-900">
                {trackedCount}
              </span>
              <span className="text-xs text-neutral-500 font-medium">
                / {maxAllowed} Competitors
              </span>
            </div>
            <div className="mt-3 text-xs text-neutral-600">
              {trackedCount >= maxAllowed ? (
                <span className="font-semibold text-amber-700">
                  Account limit reached ({trackedCount}/{maxAllowed})
                </span>
              ) : (
                <span>Continuous hourly crawling active</span>
              )}
            </div>
          </div>

          {/* Card 2: Changes (Last 7 Days) */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                Detected Changes (7d)
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
                <Flame className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display text-3xl font-extrabold text-neutral-900">
                {recentChangesCount}
              </span>
              <span className="text-xs text-emerald-600 font-medium">
                Noise-filtered
              </span>
            </div>
            <p className="mt-3 text-xs text-neutral-600">
              Verified structural and pricing diffs
            </p>
          </div>

          {/* Card 3: High Threat Alerts */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                High-Threat Moves
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600">
                <ShieldAlert className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display text-3xl font-extrabold text-neutral-900">
                {highThreatCount}
              </span>
              <span className="text-xs text-neutral-500 font-medium">
                Threat score &gt; 75
              </span>
            </div>
            <p className="mt-3 text-xs text-neutral-600">
              Armed with sales objection counter-scripts
            </p>
          </div>
        </div>

        {/* Tracked Competitors Bar */}
        {trackedDomains.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600 mb-4">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="font-display text-lg font-bold text-neutral-900">
              No competitors tracked yet
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-neutral-600 max-w-sm mx-auto">
              Add your first competitor domain. We&apos;ll automatically crawl
              their pricing, changelogs, and key surfaces.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/onboarding"
                className="inline-flex items-center gap-1.5 rounded-lg border border-black bg-black px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 transition-all cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                <span>Launch Onboarding Wizard</span>
              </Link>
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition-all cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Quick Add</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden shadow-2xs">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 bg-neutral-50/50">
              <h3 className="font-display font-bold text-sm text-neutral-900">
                Active Competitors ({trackedDomains.length})
              </h3>
              <Link
                href="/app/competitors"
                className="text-xs font-semibold text-neutral-600 hover:text-neutral-900 flex items-center gap-1"
              >
                <span>Manage all</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="divide-y divide-neutral-100">
              {trackedDomains.map((item) => (
                <div
                  key={item.id}
                  className="px-6 py-4 flex items-center justify-between hover:bg-neutral-50/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-neutral-900 text-white font-bold text-xs flex items-center justify-center uppercase">
                      {item.domain.name.charAt(0)}
                    </div>
                    <div>
                      <Link
                        href={`/app/competitors/${item.domain.id}`}
                        className="text-sm font-semibold text-neutral-900 hover:underline flex items-center gap-1.5"
                      >
                        <span>{item.domain.name}</span>
                        <ExternalLink className="h-3 w-3 text-neutral-400" />
                      </Link>
                      <p className="text-xs text-neutral-500 font-mono">
                        {item.domain.canonicalDomain}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 text-xs text-neutral-500">
                    <div>
                      <span className="text-neutral-400">Pages: </span>
                      <span className="font-semibold text-neutral-800">
                        {item.domain.pages.length}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-400">Status: </span>
                      <span className="inline-flex items-center gap-1 font-medium capitalize text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full text-[11px]">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        {item.domain.crawlStatus}
                      </span>
                    </div>
                    <div className="hidden sm:block">
                      <span className="text-neutral-400">Last crawled: </span>
                      <span className="text-neutral-700">
                        {formatRelativeTime(item.domain.lastCrawledAt)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Live Detected Changes Feed */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-neutral-900">
              Recent Strategic Changes & Battlecards
            </h3>
            <Link
              href="/app/changes"
              className="text-xs font-semibold text-neutral-600 hover:text-neutral-900 flex items-center gap-1"
            >
              <span>View full feed</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {recentChanges.length === 0 ? (
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-8 text-center text-neutral-500 text-xs">
              No changes detected recently across your tracked competitors. The
              autonomous crawler is actively monitoring.
            </div>
          ) : (
            <div className="space-y-3">
              {recentChanges.map((change) => {
                const analysis = change.userAnalyses[0];
                const threatScore = analysis?.threatScore;
                const isHigh =
                  change.impact === "high" || (threatScore && threatScore > 75);

                return (
                  <div
                    key={change.id}
                    className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-2xs hover:shadow-md transition-all space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-neutral-900 bg-neutral-100 px-2.5 py-0.5 rounded-md">
                          {change.domain.name}
                        </span>
                        <span className="text-xs text-neutral-400">&bull;</span>
                        <span className="text-xs font-mono text-neutral-500 uppercase">
                          {change.category}
                        </span>
                        <span className="text-xs text-neutral-400">&bull;</span>
                        <span className="text-xs text-neutral-500">
                          {formatRelativeTime(change.detectedAt)}
                        </span>
                      </div>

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

                    <div>
                      <h4 className="font-semibold text-sm text-neutral-900 mb-1">
                        {change.title}
                      </h4>
                      <p className="text-xs text-neutral-600 line-clamp-2 leading-relaxed">
                        {change.diffSummary ||
                          "Modified webpage content detected."}
                      </p>
                    </div>

                    {/* Motive snippet if decoded */}
                    {analysis?.motiveDecoded && (
                      <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-3 text-xs text-neutral-800">
                        <p className="font-bold text-purple-900 text-[10px] uppercase tracking-wider mb-1">
                          🧠 Decoded Motive
                        </p>
                        <p className="line-clamp-2 leading-relaxed">
                          {analysis.motiveDecoded}
                        </p>
                      </div>
                    )}

                    <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                      <span className="text-[11px] text-neutral-400">
                        Detected on {formatDate(change.detectedAt)}
                      </span>
                      <Link
                        href={`/app/changes/${change.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-neutral-900 hover:text-purple-700 transition-colors"
                      >
                        <span>Inspect Motive & Sales Script</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <AddCompetitorModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />
    </>
  );
}
