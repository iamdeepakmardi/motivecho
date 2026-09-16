"use client";

import { useState, useCallback } from "react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Lightbulb,
  TrendingUp,
  ShieldAlert,
  Target,
  Plus,
  Sparkles,
  Loader2,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { useAppStore } from "@/lib/mock-data/store";

const getCategoryIcon = (category: string) => {
  switch (category) {
    case "opportunity":
      return <TrendingUp className="h-5 w-5" />;
    case "threat":
      return <ShieldAlert className="h-5 w-5" />;
    default:
      return <Target className="h-5 w-5" />;
  }
};

const categoryColor: Record<string, string> = {
  pricing: "text-red-600 dark:text-red-400",
  product: "text-blue-600 dark:text-blue-400",
  positioning: "text-purple-600 dark:text-purple-400",
  market: "text-amber-600 dark:text-amber-400",
  opportunity: "text-emerald-600 dark:text-emerald-400",
  threat: "text-red-600 dark:text-red-400",
};

export default function InsightsList() {
  const { competitors, insights, setInsights: setStoreInsights } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Shared workspace data is loaded by AppShell; refresh only on demand.
  const fetchInsights = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/insights");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setStoreInsights(data.data);
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [setStoreInsights]);

  const handleGenerate = async () => {
    if (competitors.length === 0) {
      toast.error("No competitors added", {
        description: "Add at least one competitor before generating insights.",
      });
      return;
    }

    setGenerating(true);
    toast("Generating AI Insights", {
      description:
        "Gemini AI is analyzing patterns across your monitored competitors...",
    });

    try {
      const res = await fetch("/api/insights", { method: "POST" });
      const data = await res.json();
      if (data.success && Array.isArray(data.data) && data.data.length > 0) {
        setStoreInsights([...data.data, ...insights]);
        toast.success("Insights Generated", {
          description: `${data.data.length} new strategic insight${data.data.length > 1 ? "s" : ""} ready.`,
        });
      } else {
        toast.info("No new insights", {
          description:
            "Add more competitors or wait for more change data to accumulate.",
        });
      }
    } catch {
      toast.error("Generation failed", {
        description: "Could not connect to the AI insights engine.",
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Insights"
        description="High-level strategic patterns detected across your tracked competitors."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={fetchInsights}
              title="Refresh insights"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button
              onClick={handleGenerate}
              disabled={generating}
              className="gap-2"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Generate Insights
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : insights.length === 0 ? (
        <div className="text-center py-24 border rounded-lg bg-card space-y-4">
          <Lightbulb className="mx-auto h-12 w-12 text-muted-foreground/50" />
          <div>
            <h2 className="text-xl font-semibold mb-1">
              No AI Insights Available Yet
            </h2>
            <p className="text-muted-foreground text-sm max-w-md mx-auto">
              Once you add competitors and automated scans detect pricing,
              positioning, or feature movements, click &quot;Generate
              Insights&quot; to synthesize strategic patterns.
            </p>
          </div>
          <div className="flex items-center gap-3 justify-center">
            <Button asChild variant="outline">
              <Link href="/app/competitors">
                <Plus className="h-4 w-4 mr-1.5" />
                Add Competitors
              </Link>
            </Button>
            <Button
              onClick={handleGenerate}
              disabled={generating}
              className="gap-2"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Generate Insights
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {insights.map((insight) => {
            const relatedComps = insight.relatedCompetitorIds
              .map((id) => competitors.find((c) => c.id === id)?.name)
              .filter(Boolean)
              .join(", ");

            return (
              <Card
                key={insight.id}
                className="flex flex-col rounded-2xl border border-neutral-200/80 bg-white shadow-xs hover:shadow-md transition-all dark:bg-neutral-900/50 dark:border-neutral-800 overflow-hidden"
              >
                <CardHeader className="pb-3 border-b border-neutral-100 bg-neutral-50/70 dark:border-neutral-800 dark:bg-neutral-900/70">
                  <div className="flex items-center justify-between mb-2">
                    <div
                      className={`flex items-center gap-2 ${categoryColor[insight.category] || "text-neutral-900"}`}
                    >
                      {getCategoryIcon(insight.category)}
                      <span className="font-semibold text-xs font-mono uppercase tracking-wider">
                        {insight.category} Insight
                      </span>
                    </div>
                    <Badge variant="outline" className="bg-white border-neutral-200 font-mono text-[11px] font-semibold dark:bg-neutral-900 dark:border-neutral-700">
                      {insight.confidence}% Confidence
                    </Badge>
                  </div>
                  <CardTitle className="font-display text-xl leading-tight font-medium text-neutral-900 dark:text-neutral-100">
                    {insight.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6 space-y-5 flex-1 flex flex-col">
                  <div>
                    <h4 className="text-xs font-mono font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">
                      Observation
                    </h4>
                    <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">{insight.summary}</p>
                  </div>
                  <div>
                    <h4 className="text-xs font-mono font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">
                      Strategic Implication
                    </h4>
                    <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                      {insight.whatThisMeans}
                    </p>
                  </div>
                  <div className="mt-auto pt-4">
                    <div className="bg-neutral-50 dark:bg-neutral-900 rounded-xl p-4 border border-neutral-200/80 dark:border-neutral-800 shadow-2xs">
                      <h4 className="text-xs font-mono font-semibold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider mb-1.5">
                        Recommended Action
                      </h4>
                      <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                        {insight.recommendedAction}
                      </p>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 text-xs text-neutral-500 flex items-center justify-between">
                    <span>
                      Based on activity from:{" "}
                      <strong className="text-neutral-900 dark:text-neutral-100">
                        {relatedComps || "Monitored competitors"}
                      </strong>
                    </span>
                    <span className="text-xs font-mono">
                      {new Date(insight.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
