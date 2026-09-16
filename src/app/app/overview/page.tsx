"use client";

import { useMemo } from "react";
import Link from "next/link";
import { format, subDays } from "date-fns";
import {
  Target,
  Zap,
  ArrowRight,
  Plus,
  Globe,
  CheckCircle2,
  AlertCircle,
  Tag,
  Layers,
  MessageSquare,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { useAppStore } from "@/lib/mock-data/store";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function Overview() {
  const { competitors, changes } = useAppStore();

  const activeCompetitors = competitors.filter((c) => c.status === "active").length;
  const recentChanges = changes.filter(
    (c) => new Date(c.detectedAt) > subDays(new Date(), 7),
  );
  const unreviewedCount = changes.filter((c) => !c.reviewed).length;

  const sortedChanges = useMemo(() => {
    return [...changes].sort(
      (a, b) => new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
    );
  }, [changes]);

  // Category counts for quick pulse
  const categoryCounts = useMemo(() => {
    return {
      pricing: changes.filter((c) => c.type === "pricing").length,
      product: changes.filter((c) => c.type === "product").length,
      messaging: changes.filter((c) => c.type === "messaging").length,
    };
  }, [changes]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Intelligence Overview"
        description="Real-time website shifts, strategic motives, and sales battlecards."
        action={
          <Button asChild>
            <Link href="/app/competitors">
              <Plus className="h-4 w-4 mr-1.5" />
              Add Competitor
            </Link>
          </Button>
        }
      />

      {/* Primary Metrics (3 focused signals, zero vanity noise) */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <StatCard
          title="Monitored Competitors"
          value={competitors.length}
          icon={<Globe className="h-4 w-4 text-neutral-700 dark:text-neutral-300" />}
          description={`${activeCompetitors} active continuous scans`}
        />
        <StatCard
          title="Recent Movements (7d)"
          value={recentChanges.length}
          icon={<Zap className="h-4 w-4 text-amber-500" />}
          description={
            recentChanges.length === 1
              ? "1 website shift detected"
              : `${recentChanges.length} website shifts detected`
          }
        />
        <StatCard
          title="Unreviewed Changes"
          value={unreviewedCount}
          icon={
            unreviewedCount > 0 ? (
              <AlertCircle className="h-4 w-4 text-amber-500" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            )
          }
          description={
            unreviewedCount > 0
              ? "Requiring review or sales play"
              : "All caught up"
          }
        />
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-12 items-start">
        {/* Main Feed: Recent Movements */}
        <div className="lg:col-span-8 space-y-4">
          <Card className="rounded-2xl border border-neutral-200/80 bg-white shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800">
            <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <CardTitle className="font-heading text-base font-semibold text-neutral-900 dark:text-neutral-100">Recent Movements</CardTitle>
                <CardDescription className="text-xs text-neutral-500 dark:text-neutral-400">
                  Latest competitor updates and decoded strategic motives
                </CardDescription>
              </div>
              {changes.length > 0 && (
                <Button asChild variant="ghost" size="sm" className="text-xs">
                  <Link href="/app/changes">
                    View all ({changes.length})
                    <ArrowRight className="h-3 w-3 ml-1" />
                  </Link>
                </Button>
              )}
            </CardHeader>
            <CardContent className="pt-4">
              {competitors.length === 0 ? (
                <div className="rounded-xl border border-dashed border-neutral-200 dark:border-neutral-800 p-8 text-center space-y-3 bg-neutral-50/50 dark:bg-neutral-900/30">
                  <div className="h-10 w-10 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 flex items-center justify-center mx-auto">
                    <Target className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">No competitors tracked yet</h4>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm mx-auto">
                      Add a competitor domain to start tracking automated visual and semantic diffs.
                    </p>
                  </div>
                  <Button asChild size="sm">
                    <Link href="/app/competitors">
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      Add your first competitor
                    </Link>
                  </Button>
                </div>
              ) : sortedChanges.length === 0 ? (
                <div className="rounded-xl border border-dashed border-neutral-200 dark:border-neutral-800 p-8 text-center space-y-2 bg-neutral-50/50 dark:bg-neutral-900/30">
                  <div className="h-10 w-10 rounded-full bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <h4 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">Monitoring {competitors.length} competitors</h4>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-sm mx-auto">
                    Automated background crawlers are scanning every hour. Diffs and decoded motives will appear here as changes occur.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {sortedChanges.slice(0, 5).map((change) => {
                    const competitor = competitors.find((c) => c.id === change.competitorId);
                    return (
                      <div
                        key={change.id}
                        className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                      >
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-xs text-neutral-700 dark:text-neutral-300">
                              {competitor?.name || "Competitor"}
                            </span>
                            <span className="text-neutral-300 dark:text-neutral-700 text-xs">•</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border capitalize ${
                                change.type === "pricing"
                                  ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50"
                                  : change.type === "product"
                                    ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50"
                                    : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50"
                              }`}
                            >
                              {change.type}
                            </span>
                            <span className="text-[11px] font-mono text-neutral-400 dark:text-neutral-500">
                              {format(new Date(change.detectedAt), "MMM d, h:mm a")}
                            </span>
                          </div>

                          <Link
                            href={`/app/changes/${change.id}`}
                            className="font-semibold text-sm text-neutral-900 hover:text-neutral-700 dark:text-neutral-100 dark:hover:text-neutral-300 block leading-snug"
                          >
                            {change.title}
                          </Link>

                          {change.motiveDecoded && (
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1 italic">
                              &ldquo;{change.motiveDecoded}&rdquo;
                            </p>
                          )}
                        </div>

                        <div className="shrink-0 flex items-center gap-2">
                          <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                            <Link href={`/app/changes/${change.id}`}>
                              Inspect Diff
                              <ArrowRight className="h-3 w-3 ml-1" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar: Shift Breakdown & Tracked Snapshot */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="rounded-2xl border border-neutral-200/80 bg-white shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800">
            <CardHeader className="pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <CardTitle className="font-heading text-base font-semibold text-neutral-900 dark:text-neutral-100">Activity by Category</CardTitle>
              <CardDescription className="text-xs text-neutral-500 dark:text-neutral-400">Distribution of detected market moves</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-4">
              <Link
                href="/app/changes?type=pricing"
                className="flex items-center justify-between p-3 rounded-xl border border-neutral-200/80 bg-white hover:border-neutral-300 hover:shadow-xs transition-all dark:bg-neutral-900 dark:border-neutral-800"
              >
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-red-50 text-red-600 border border-red-200/80 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900/50 flex items-center justify-center">
                    <Tag className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">Pricing Shifts</div>
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Tier & package updates</div>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-neutral-900 dark:text-neutral-100">{categoryCounts.pricing}</span>
              </Link>

              <Link
                href="/app/changes?type=product"
                className="flex items-center justify-between p-3 rounded-xl border border-neutral-200/80 bg-white hover:border-neutral-300 hover:shadow-xs transition-all dark:bg-neutral-900 dark:border-neutral-800"
              >
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/80 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/50 flex items-center justify-center">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">Product Releases</div>
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400">New features & modules</div>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-neutral-900 dark:text-neutral-100">{categoryCounts.product}</span>
              </Link>

              <Link
                href="/app/changes?type=messaging"
                className="flex items-center justify-between p-3 rounded-xl border border-neutral-200/80 bg-white hover:border-neutral-300 hover:shadow-xs transition-all dark:bg-neutral-900 dark:border-neutral-800"
              >
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-600 border border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50 flex items-center justify-center">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">Messaging Moves</div>
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Positioning & hero copy</div>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-neutral-900 dark:text-neutral-100">{categoryCounts.messaging}</span>
              </Link>
            </CardContent>
          </Card>

          {/* Quick Jump / Battlecards link */}
          <div className="p-4 rounded-xl border border-amber-200/80 bg-amber-50/40 flex items-center justify-between gap-3 dark:border-amber-900/50 dark:bg-amber-950/20">
            <div>
              <div className="text-xs font-mono font-semibold text-amber-900 dark:text-amber-200 uppercase tracking-wider">Sales Battlecards</div>
              <div className="text-[11px] text-amber-700 dark:text-amber-300">Turnkey plays ready for your team</div>
            </div>
            <Button asChild size="sm" variant="outline" className="h-8 text-xs shrink-0 border-amber-300 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:text-amber-200 dark:hover:bg-amber-900/40">
              <Link href="/app/changes">View Plays</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
