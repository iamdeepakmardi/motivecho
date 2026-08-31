"use client";

import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAppStore } from "@/lib/mock-data/store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Lightbulb, TrendingUp, ShieldAlert, Target } from "lucide-react";

const getCategoryIcon = (category: string) => {
  switch (category) {
    case 'opportunity': return <TrendingUp className="h-5 w-5" />;
    case 'threat': return <ShieldAlert className="h-5 w-5" />;
    default: return <Target className="h-5 w-5" />;
  }
};

export default function InsightsList() {
  const { insights, competitors } = useAppStore();

  return (
    <div className="space-y-6">
      <PageHeader 
        title="AI Insights" 
        description="High-level strategic patterns detected across your tracked competitors."
      />

      <div className="grid gap-6 md:grid-cols-2">
        {insights.map(insight => {
          const relatedComps = insight.relatedCompetitorIds
            .map(id => competitors.find(c => c.id === id)?.name)
            .filter(Boolean)
            .join(", ");

          return (
            <Card key={insight.id} className="flex flex-col border-primary/20">
              <CardHeader className="pb-3 border-b border-border/40 bg-muted/20">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 text-primary">
                    <Lightbulb className="h-5 w-5" />
                    <span className="font-semibold text-sm uppercase tracking-wider">{insight.category} Insight</span>
                  </div>
                  <Badge variant="outline" className="bg-background">
                    {insight.confidence}% Confidence
                  </Badge>
                </div>
                <CardTitle className="text-xl leading-tight">{insight.title}</CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-6 flex-1 flex flex-col">
                <div>
                  <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">Observation</h4>
                  <p className="text-sm leading-relaxed">{insight.summary}</p>
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">Strategic Implication</h4>
                  <p className="text-sm leading-relaxed">{insight.whatThisMeans}</p>
                </div>
                <div className="mt-auto pt-6">
                  <div className="bg-primary/10 rounded-lg p-4 border border-primary/20">
                    <h4 className="text-sm font-semibold text-primary uppercase tracking-wider mb-2">Recommended Action</h4>
                    <p className="text-sm font-medium">{insight.recommendedAction}</p>
                  </div>
                </div>
                <div className="pt-4 border-t text-xs text-muted-foreground flex items-center justify-between">
                  <span>Based on activity from: <strong className="text-foreground">{relatedComps}</strong></span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
