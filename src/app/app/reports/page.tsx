"use client";

import { useState } from "react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAppStore } from "@/lib/mock-data/store";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Download, Sparkles, Loader2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { format } from "date-fns";

export default function ReportsList() {
  const { reports, addReport } = useAppStore();
  const [generating, setGenerating] = useState(false);

  const handleGenerateReport = async () => {
    setGenerating(true);
    toast("Generating Executive Brief", {
      description: "Gemini AI is analyzing all competitor data...",
    });

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period: "weekly" }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        addReport(data.data);
        toast.success("Executive Brief Generated", {
          description: data.data.title,
        });
      } else {
        toast.error("Failed to generate report");
      }
    } catch (err) {
      toast.error("Generation error", {
        description: "Could not complete report synthesis.",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleExport = () => {
    toast("PDF export ready", {
      description: "Generating printable report summary.",
    });
    window.print();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Reports"
        description="Auto-generated strategic summaries of competitive movements."
        action={
          <Button
            onClick={handleGenerateReport}
            disabled={generating}
            className="gap-2"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Generate New Brief
          </Button>
        }
      />

      {reports.length === 0 ? (
        <div className="text-center py-24 border rounded-lg bg-card space-y-4">
          <FileText className="mx-auto h-12 w-12 text-muted-foreground/50" />
          <div>
            <h2 className="text-xl font-semibold mb-1">
              No Executive Reports Generated
            </h2>
            <p className="text-muted-foreground text-sm max-w-md mx-auto">
              Generate an on-demand AI executive summary of competitive
              movements across your tracked competitors.
            </p>
          </div>
          <Button
            onClick={handleGenerateReport}
            disabled={generating}
            className="gap-2"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Generate New Brief
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {reports.map((report) => (
            <Card key={report.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-center justify-between mb-2">
                  <FileText className="h-6 w-6 text-primary" />
                  <span className="text-xs text-muted-foreground uppercase tracking-wider">
                    {report.period}
                  </span>
                </div>
                <CardTitle className="line-clamp-2">{report.title}</CardTitle>
                <CardDescription>{report.dateRangeLabel}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between">
                <div className="space-y-4 mb-6">
                  <div className="text-sm text-muted-foreground line-clamp-3">
                    {report.executiveSummary}
                  </div>
                  <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                    <div>
                      <div className="text-2xl font-bold">
                        {report.changesCount}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Changes
                      </div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-destructive">
                        {report.highImpactCount}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        High Impact
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-auto">
                  <Button asChild className="flex-1">
                    <Link href={`/app/reports/${report.id}`}>View Report</Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleExport}
                    title="Export PDF"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
