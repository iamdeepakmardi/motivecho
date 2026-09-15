"use client";

import { PageHeader } from "@/components/dashboard/PageHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { useAppStore } from "@/lib/mock-data/store";
import {
  Target,
  Zap,
  AlertTriangle,
  Activity,
  ArrowUpRight,
  Plus,
  Sparkles,
  ShieldAlert,
  Globe,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { format, subDays } from "date-fns";
import { useMemo } from "react";

export default function Overview() {
  const { competitors, changes, alerts } = useAppStore();

  const activeCompetitors = competitors.filter(
    (c) => c.status === "active",
  ).length;
  const recentChanges = changes.filter(
    (c) => new Date(c.detectedAt) > subDays(new Date(), 7),
  ).length;
  const unreadAlerts = alerts.filter((a) => !a.read).length;

  const competitorCount = competitors.filter(
    (c) => (c.domainType || "competitor") === "competitor",
  ).length;
  const ownAndPartnersCount = competitors.filter(
    (c) => c.domainType && c.domainType !== "competitor",
  ).length;

  const avgThreatScore = useMemo(() => {
    if (changes.length === 0) return 65;
    const scores = changes.map(
      (c) =>
        c.threatScore ||
        (c.impact === "high" ? 85 : c.impact === "medium" ? 60 : 35),
    );
    const sum = scores.reduce((acc, s) => acc + s, 0);
    return Math.round(sum / scores.length);
  }, [changes]);

  const highImpactChanges = changes
    .filter((c) => c.impact === "high" || (c.threatScore && c.threatScore >= 75))
    .sort(
      (a, b) =>
        new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
    )
    .slice(0, 4);

  // Compute live chart data from real changes — uses proper Date comparison not fragile string prefix
  const chartData = Array.from({ length: 7 }).map((_, i) => {
    const targetDate = subDays(new Date(), 6 - i);
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);
    const dateLabel = format(targetDate, "MMM dd");

    const daysChanges = changes.filter((c) => {
      if (!c.detectedAt) return false;
      const d = new Date(c.detectedAt);
      return d >= startOfDay && d <= endOfDay;
    });
    const pricing = daysChanges.filter((c) => c.type === "pricing").length;
    const product = daysChanges.filter((c) => c.type === "product").length;
    const messaging = daysChanges.filter((c) => c.type === "messaging").length;

    return {
      date: dateLabel,
      pricing,
      product,
      messaging,
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Autonomous market intelligence, threat index, and sales battlecards."
        action={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline">
              <Link href="/app/competitors">
                <Plus className="h-4 w-4 mr-1.5" />
                Add Domain
              </Link>
            </Button>
            <Button asChild>
              <Link href="/app/reports">Generate Report</Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Threat Radar Index"
          value={`${avgThreatScore}/100`}
          icon={<ShieldAlert className={`h-4 w-4 ${avgThreatScore > 75 ? "text-red-500" : "text-amber-500"}`} />}
          description={avgThreatScore > 75 ? "critical threat level" : avgThreatScore > 50 ? "elevated category move" : "stable baseline"}
        />
        <StatCard
          title="Monitored Domains"
          value={competitors.length}
          icon={<Globe className="h-4 w-4 text-primary" />}
          description={`${competitorCount} rivals • ${ownAndPartnersCount} own/partners`}
        />
        <StatCard
          title="High Impact Shifts"
          value={highImpactChanges.length}
          icon={<Zap className="h-4 w-4 text-amber-500" />}
          description="requiring sales plays"
        />
        <StatCard
          title="Sales Battlecards Ready"
          value={changes.length}
          icon={<Target className="h-4 w-4 text-emerald-500" />}
          description="turnkey objection scripts"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-7">
        <Card className="md:col-span-4">
          <CardHeader>
            <CardTitle>Change Activity (Last 7 Days)</CardTitle>
            <CardDescription>
              Volume of detected changes by category
            </CardDescription>
          </CardHeader>
          <CardContent className="px-2">
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="colorProduct"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="var(--color-primary)"
                        stopOpacity={0.3}
                      />
                      <stop
                        offset="95%"
                        stopColor="var(--color-primary)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="date"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <CartesianGrid
                    vertical={false}
                    stroke="hsl(var(--border))"
                    strokeDasharray="3 3"
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid hsl(var(--border))",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="product"
                    stackId="1"
                    stroke="hsl(var(--primary))"
                    fill="url(#colorProduct)"
                  />
                  <Area
                    type="monotone"
                    dataKey="pricing"
                    stackId="1"
                    stroke="hsl(var(--chart-2))"
                    fill="hsl(var(--chart-2))"
                    fillOpacity={0.2}
                  />
                  <Area
                    type="monotone"
                    dataKey="messaging"
                    stackId="1"
                    stroke="hsl(var(--chart-3))"
                    fill="hsl(var(--chart-3))"
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              AI Weekly Summary
            </CardTitle>
            <CardDescription>Generated strategic insights</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {competitors.length === 0 ? (
              <div className="rounded-md bg-muted/40 p-6 text-center text-sm text-muted-foreground space-y-3">
                <p>No competitors currently tracked.</p>
                <Button asChild size="sm" variant="outline">
                  <Link href="/app/competitors">
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Add your first competitor
                  </Link>
                </Button>
              </div>
            ) : changes.length === 0 ? (
              <div className="rounded-md bg-muted/40 p-6 text-center text-sm text-muted-foreground space-y-2">
                <p className="font-medium text-foreground">
                  Monitoring active for {competitors.length} competitors.
                </p>
                <p>
                  Gemini AI will synthesize strategic insights and trends once
                  the first website changes are detected.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-md bg-muted/50 p-4 text-sm leading-relaxed text-muted-foreground">
                  <p className="mb-2">
                    <strong className="text-foreground">Latest Trends:</strong>{" "}
                    Actively monitoring {competitors.length} competitors across{" "}
                    {changes.length} recorded change events.
                  </p>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-1">
                    Recommended Action
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    Run a manual crawl scan in the Monitoring tab to verify
                    fresh DOM snapshots.
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-amber-500" />
              Armed Sales Battlecards & Critical Shifts
            </CardTitle>
            <CardDescription>
              High-threat competitor moves with ready-to-dispatch objection plays
            </CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/app/changes">View All Changes</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {highImpactChanges.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground border rounded-lg border-dashed">
              <p className="text-sm">No high impact changes recorded yet.</p>
              <p className="text-xs text-muted-foreground mt-1">
                Changes detected by automated scans will show up here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {highImpactChanges.map((change) => {
                const competitor = competitors.find(
                  (c) => c.id === change.competitorId,
                );
                const score = change.threatScore || 85;
                return (
                  <div
                    key={change.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-xl hover:bg-muted/30 transition-all gap-4"
                  >
                    <div className="flex gap-3">
                      <div className="mt-0.5">
                        <Badge
                          variant="outline"
                          className={`font-semibold text-xs whitespace-nowrap ${
                            score > 75
                              ? "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                              : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          Threat {score}/100
                        </Badge>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            href={`/app/changes/${change.id}`}
                            className="font-semibold hover:underline text-sm md:text-base"
                          >
                            {change.title}
                          </Link>
                        </div>

                        {change.motiveDecoded && (
                          <p className="text-xs text-muted-foreground line-clamp-1 italic">
                            &quot;{change.motiveDecoded}&quot;
                          </p>
                        )}

                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">
                            {competitor?.name || "Competitor"}
                          </span>
                          <span>•</span>
                          <span className="capitalize">{change.type}</span>
                          <span>•</span>
                          <span>
                            {format(
                              new Date(change.detectedAt),
                              "MMM d, h:mm a",
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <Button asChild size="sm" className="h-8 text-xs gap-1">
                        <Link href={`/battlecards/${change.id}`} target="_blank">
                          <Target className="h-3.5 w-3.5" />
                          Battlecard
                        </Link>
                      </Button>
                      <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                        <Link href={`/app/changes/${change.id}`}>
                          Inspect Diff
                          <ArrowUpRight className="h-3 w-3 ml-1" />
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
  );
}
