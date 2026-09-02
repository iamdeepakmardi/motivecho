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
import { useEffect } from "react";

export default function Overview() {
  const { competitors, changes, alerts, syncFromBackend } = useAppStore();

  useEffect(() => {
    void syncFromBackend();
  }, [syncFromBackend]);

  const activeCompetitors = competitors.filter(
    (c) => c.status === "active",
  ).length;
  const recentChanges = changes.filter(
    (c) => new Date(c.detectedAt) > subDays(new Date(), 7),
  ).length;
  const unreadAlerts = alerts.filter((a) => !a.read).length;

  const highImpactChanges = changes
    .filter((c) => c.impact === "high")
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
        description="Here's what's happening in your competitive landscape today."
        action={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline">
              <Link href="/app/competitors">
                <Plus className="h-4 w-4 mr-1.5" />
                Add Competitor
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
          title="Active Competitors"
          value={activeCompetitors}
          icon={<Target className="h-4 w-4" />}
          description="currently monitored"
        />
        <StatCard
          title="Changes (Last 7d)"
          value={recentChanges}
          icon={<Activity className="h-4 w-4" />}
          description="across tracked domains"
        />
        <StatCard
          title="High Impact Events"
          value={highImpactChanges.length}
          icon={<Zap className="h-4 w-4" />}
          description="needs review"
        />
        <StatCard
          title="Unread Alerts"
          value={unreadAlerts}
          icon={<AlertTriangle className="h-4 w-4" />}
          description="action required"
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
            <CardTitle>High Impact Changes</CardTitle>
            <CardDescription>
              Recent competitor updates requiring your attention
            </CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/app/changes">View All</Link>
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
                return (
                  <div
                    key={change.id}
                    className="flex items-start justify-between p-4 border rounded-lg hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex gap-4">
                      <div className="mt-0.5">
                        <Badge variant="destructive" className="capitalize">
                          {change.impact}
                        </Badge>
                      </div>
                      <div>
                        <Link
                          href={`/app/changes/${change.id}`}
                          className="font-semibold hover:underline"
                        >
                          {change.title}
                        </Link>
                        <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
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
                    <Button asChild variant="ghost" size="icon">
                      <Link href={`/app/changes/${change.id}`}>
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </Button>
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
