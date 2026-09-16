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
          icon={<Globe className="h-4 w-4 text-primary" />}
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
              <AlertCircle className="h-4 w-4 text-primary" />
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
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base">Recent Movements</CardTitle>
                <CardDescription>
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
            <CardContent>
              {competitors.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center space-y-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                    <Target className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm">No competitors tracked yet</h4>
                    <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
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
                <div className="rounded-lg border border-dashed p-8 text-center space-y-2">
                  <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <h4 className="font-semibold text-sm">Monitoring {competitors.length} competitors</h4>
                  <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                    Automated background crawlers are scanning every hour. Diffs and decoded motives will appear here as changes occur.
                  </p>
                </div>
              ) : (
                <div className="divide-y">
                  {sortedChanges.slice(0, 5).map((change) => {
                    const competitor = competitors.find((c) => c.id === change.competitorId);
                    return (
                      <div
                        key={change.id}
                        className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                      >
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-xs text-muted-foreground">
                              {competitor?.name || "Competitor"}
                            </span>
                            <span className="text-muted-foreground text-xs">•</span>
                            <Badge
                              variant={
                                change.type === "pricing"
                                  ? "destructive"
                                  : change.type === "product"
                                    ? "default"
                                    : "secondary"
                              }
                              className="text-[10px] px-1.5 py-0 capitalize font-medium"
                            >
                              {change.type}
                            </Badge>
                            <span className="text-[11px] text-muted-foreground">
                              {format(new Date(change.detectedAt), "MMM d, h:mm a")}
                            </span>
                          </div>

                          <Link
                            href={`/app/changes/${change.id}`}
                            className="font-semibold text-sm hover:underline block leading-snug"
                          >
                            {change.title}
                          </Link>

                          {change.motiveDecoded && (
                            <p className="text-xs text-muted-foreground line-clamp-1 italic">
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
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Activity by Category</CardTitle>
              <CardDescription>Distribution of detected market moves</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link
                href="/app/changes?type=pricing"
                className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-md bg-red-500/10 text-red-500 flex items-center justify-center">
                    <Tag className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold">Pricing Shifts</div>
                    <div className="text-[11px] text-muted-foreground">Tier & package updates</div>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold">{categoryCounts.pricing}</span>
              </Link>

              <Link
                href="/app/changes?type=product"
                className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-md bg-blue-500/10 text-blue-500 flex items-center justify-center">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold">Product Releases</div>
                    <div className="text-[11px] text-muted-foreground">New features & modules</div>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold">{categoryCounts.product}</span>
              </Link>

              <Link
                href="/app/changes?type=messaging"
                className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-md bg-amber-500/10 text-amber-500 flex items-center justify-center">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold">Messaging Moves</div>
                    <div className="text-[11px] text-muted-foreground">Positioning & hero copy</div>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold">{categoryCounts.messaging}</span>
              </Link>
            </CardContent>
          </Card>

          {/* Quick Jump / Battlecards link */}
          <div className="p-4 rounded-xl border bg-muted/30 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-foreground">Sales Objection Battlecards</div>
              <div className="text-[11px] text-muted-foreground">Turnkey plays ready for your team</div>
            </div>
            <Button asChild size="sm" variant="secondary" className="h-8 text-xs shrink-0">
              <Link href="/app/changes">View Plays</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
