"use client";

import { useEffect, useState, useCallback } from "react";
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
import { Insight } from "@/lib/mock-data/types";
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
  pricing: "text-amber-500",
  product: "text-blue-500",
  positioning: "text-violet-500",
  market: "text-cyan-500",
  opportunity: "text-green-500",
  threat: "text-red-500",
};

export default function InsightsList() {
  const { competitors, insights: storeInsights, setInsights: setStoreInsights } = useAppStore();
  const [insights, setInsights] = useState<Insight[]>(storeInsights || []);
  const [loading, setLoading] = useState(storeInsights.length === 0);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (storeInsights.length > 0 && insights.length === 0) {
      setInsights(storeInsights);
      setLoading(false);
    }
  }, [storeInsights, insights.length]);

  // Fetch existing insights on mount and on manual refresh in the background
  const fetchInsights = useCallback(async () => {
    if (insights.length === 0) {
      setLoading(true);
    }
    try {
      const res = await fetch("/api/insights");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setInsights(data.data);
        setStoreInsights(data.data);
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [insights.length, setStoreInsights]);

  useEffect(() => {
    let active = true;
    fetch("/api/insights")
      .then((res) => res.json())
      .then((data) => {
        if (active && data.success && Array.isArray(data.data)) {
          setInsights(data.data);
          setStoreInsights(data.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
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
        setInsights((prev) => [...data.data, ...prev]);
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
                className="flex flex-col border-primary/20"
              >
                <CardHeader className="pb-3 border-b border-border/40 bg-muted/20">
                  <div className="flex items-center justify-between mb-2">
                    <div
                      className={`flex items-center gap-2 ${categoryColor[insight.category] || "text-primary"}`}
                    >
                      {getCategoryIcon(insight.category)}
                      <span className="font-semibold text-sm uppercase tracking-wider">
                        {insight.category} Insight
                      </span>
                    </div>
                    <Badge variant="outline" className="bg-background">
                      {insight.confidence}% Confidence
                    </Badge>
                  </div>
                  <CardTitle className="text-xl leading-tight">
                    {insight.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6 space-y-6 flex-1 flex flex-col">
                  <div>
                    <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                      Observation
                    </h4>
                    <p className="text-sm leading-relaxed">{insight.summary}</p>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                      Strategic Implication
                    </h4>
                    <p className="text-sm leading-relaxed">
                      {insight.whatThisMeans}
                    </p>
                  </div>
                  <div className="mt-auto pt-6">
                    <div className="bg-primary/10 rounded-lg p-4 border border-primary/20">
                      <h4 className="text-sm font-semibold text-primary uppercase tracking-wider mb-2">
                        Recommended Action
                      </h4>
                      <p className="text-sm font-medium">
                        {insight.recommendedAction}
                      </p>
                    </div>
                  </div>
                  <div className="pt-4 border-t text-xs text-muted-foreground flex items-center justify-between">
                    <span>
                      Based on activity from:{" "}
                      <strong className="text-foreground">
                        {relatedComps || "Monitored competitors"}
                      </strong>
                    </span>
                    <span className="text-xs">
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
