"use client";

import { PageHeader } from "@/components/dashboard/PageHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { useAppStore } from "@/lib/mock-data/store";
import { Target, Zap, AlertTriangle, Activity, ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

const chartData = Array.from({ length: 7 }).map((_, i) => ({
  date: format(subDays(new Date(), 6 - i), "MMM dd"),
  pricing: Math.floor(Math.random() * 10),
  product: Math.floor(Math.random() * 15),
  messaging: Math.floor(Math.random() * 8),
}));

export default function Overview() {
  const { competitors, changes, alerts } = useAppStore();
  
  const activeCompetitors = competitors.filter(c => c.status === "active").length;
  const recentChanges = changes.filter(c => new Date(c.detectedAt) > subDays(new Date(), 7)).length;
  const unreadAlerts = alerts.filter(a => !a.read).length;

  const highImpactChanges = changes
    .filter(c => c.impact === "high")
    .sort((a, b) => new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime())
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Overview" 
        description="Here's what's happening in your competitive landscape today."
        action={
          <Button asChild>
            <Link href="/app/reports">Generate Report</Link>
          </Button>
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
          trend={{ value: "+12%", positive: true }}
          description="vs previous 7 days"
        />
        <StatCard
          title="High Impact Events"
          value={highImpactChanges.length}
          icon={<Zap className="h-4 w-4" />}
          trend={{ value: "-2", positive: true }}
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
            <CardDescription>Volume of detected changes by category</CardDescription>
          </CardHeader>
          <CardContent className="px-2">
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorProduct" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis fontSize={12} tickLine={false} axisLine={false} />
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                  <Tooltip 
                    contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))' }}
                  />
                  <Area type="monotone" dataKey="product" stackId="1" stroke="hsl(var(--primary))" fill="url(#colorProduct)" />
                  <Area type="monotone" dataKey="pricing" stackId="1" stroke="hsl(var(--chart-2))" fill="hsl(var(--chart-2))" fillOpacity={0.2} />
                  <Area type="monotone" dataKey="messaging" stackId="1" stroke="hsl(var(--chart-3))" fill="hsl(var(--chart-3))" fillOpacity={0.2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-3">
          <CardHeader>
            <CardTitle>AI Weekly Summary</CardTitle>
            <CardDescription>Generated strategic insights</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-md bg-muted/50 p-4 text-sm leading-relaxed text-muted-foreground">
              <p className="mb-2"><strong className="text-foreground">Pricing Volatility:</strong> We observed 3 hidden price increases this week via feature gating, particularly in the project management space.</p>
              <p><strong className="text-foreground">Positioning Trend:</strong> 60% of monitored competitors have updated their homepages to heavily emphasize "AI-first" capabilities, moving away from traditional feature lists.</p>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-2">Recommended Action</h4>
              <p className="text-sm text-muted-foreground">Ensure your sales team is prepared with competitive battlecards focusing on data privacy and workflow reliability to counter the AI hype.</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>High Impact Changes</CardTitle>
            <CardDescription>Recent competitor updates requiring your attention</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/app/changes">View All</Link>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {highImpactChanges.map(change => {
              const competitor = competitors.find(c => c.id === change.competitorId);
              return (
                <div key={change.id} className="flex items-start justify-between p-4 border rounded-lg hover:bg-muted/30 transition-colors">
                  <div className="flex gap-4">
                    <div className="mt-0.5">
                      <Badge variant="destructive" className="capitalize">{change.impact}</Badge>
                    </div>
                    <div>
                      <Link href={`/app/changes/${change.id}`} className="font-semibold hover:underline">
                        {change.title}
                      </Link>
                      <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">{competitor?.name}</span>
                        <span>•</span>
                        <span className="capitalize">{change.type}</span>
                        <span>•</span>
                        <span>{format(new Date(change.detectedAt), "MMM d, h:mm a")}</span>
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
        </CardContent>
      </Card>
    </div>
  );
}
