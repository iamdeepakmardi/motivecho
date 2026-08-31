"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/mock-data/store";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ExternalLink, Activity, Zap, Play, Pause } from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { StatCard } from "@/components/dashboard/StatCard";

export default function CompetitorDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { competitors, changes, toggleMonitoringStatus } = useAppStore();
  
  const comp = competitors.find(c => c.id === id);
  const compChanges = changes
    .filter(c => c.competitorId === id)
    .sort((a, b) => new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime());

  if (!comp) {
    return (
      <div className="text-center py-24">
        <h2 className="text-2xl font-semibold">Competitor not found</h2>
        <Button variant="link" onClick={() => router.push("/app/competitors")}>Back to list</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" size="sm" className="-ml-3 mb-2 text-muted-foreground" asChild>
          <Link href="/app/competitors"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Competitors</Link>
        </Button>
        <PageHeader 
          title={comp.name}
          description={comp.domain}
          action={
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => toggleMonitoringStatus(comp.id)}>
                {comp.status === "active" ? <><Pause className="mr-2 h-4 w-4" /> Pause Monitoring</> : <><Play className="mr-2 h-4 w-4" /> Resume Monitoring</>}
              </Button>
              <Button asChild>
                <a href={`https://${comp.domain}`} target="_blank" rel="noreferrer">
                  Visit Site <ExternalLink className="ml-2 h-4 w-4" />
                </a>
              </Button>
            </div>
          }
        />
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard title="Risk Score" value={`${comp.riskScore}/100`} />
        <StatCard title="Total Changes" value={comp.changesCount} icon={<Activity className="h-4 w-4" />} />
        <StatCard title="High Impact" value={comp.highImpactChangesCount} icon={<Zap className="h-4 w-4" />} />
        <StatCard title="Monitoring" value={comp.monitoringFrequency} className="capitalize" />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-6 md:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Current State</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <strong className="block mb-1">Headline</strong>
                <p className="text-muted-foreground">"{comp.currentHeadline}"</p>
              </div>
              <div>
                <strong className="block mb-1">Positioning</strong>
                <p className="text-muted-foreground">{comp.currentPositioning}</p>
              </div>
              <div>
                <strong className="block mb-1">Pricing</strong>
                <p className="text-muted-foreground">{comp.currentPricingSummary}</p>
              </div>
              <div>
                <strong className="block mb-1">Feature Categories</strong>
                <div className="flex flex-wrap gap-2 mt-2">
                  {comp.featureCategories.map(cat => (
                    <Badge key={cat} variant="secondary">{cat}</Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Changes</CardTitle>
              <Button variant="link" asChild>
                <Link href={`/app/changes?competitor=${comp.id}`}>View all</Link>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
                {compChanges.slice(0, 5).map(change => (
                  <div key={change.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                    <div className="flex items-center justify-center w-10 h-10 rounded-full border bg-background shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10">
                      <div className={`w-2.5 h-2.5 rounded-full ${change.impact === 'high' ? 'bg-red-500' : change.impact === 'medium' ? 'bg-amber-500' : 'bg-green-500'}`}></div>
                    </div>
                    <Card className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 shadow-sm hover:shadow-md transition-shadow">
                      <div className="flex items-center justify-between mb-1">
                        <Badge variant="outline" className="capitalize">{change.type}</Badge>
                        <span className="text-xs text-muted-foreground">{format(new Date(change.detectedAt), "MMM d, h:mm a")}</span>
                      </div>
                      <Link href={`/app/changes/${change.id}`} className="font-semibold text-sm hover:underline line-clamp-1 mb-1">
                        {change.title}
                      </Link>
                      <p className="text-xs text-muted-foreground line-clamp-2">{change.aiExplanation}</p>
                    </Card>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
