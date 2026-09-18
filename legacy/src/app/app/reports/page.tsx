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
            className="gap-2 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 dark:hover:ring-neutral-800"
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
        <div className="text-center py-24 rounded-2xl border border-neutral-200/80 bg-white dark:bg-neutral-900/50 dark:border-neutral-800 shadow-xs space-y-4">
          <div className="mx-auto h-12 w-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-display font-medium text-neutral-900 dark:text-neutral-100 mb-1">
              No Executive Reports Generated
            </h2>
            <p className="text-neutral-500 text-sm max-w-md mx-auto">
              Generate an on-demand AI executive summary of competitive movements across your tracked competitors.
            </p>
          </div>
          <Button
            onClick={handleGenerateReport}
            disabled={generating}
            className="gap-2 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 dark:hover:ring-neutral-800"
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
            <div
              key={report.id}
              className="flex flex-col rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs hover:shadow-md transition-all dark:bg-neutral-900/50 dark:border-neutral-800"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="h-8 w-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-neutral-100">
                  <FileText className="h-4 w-4" />
                </div>
                <span className="px-2 py-0.5 rounded-md font-mono text-[10px] tracking-wider uppercase bg-neutral-100 text-neutral-600 border border-neutral-200 dark:bg-neutral-800 dark:text-neutral-400 dark:border-neutral-700">
                  {report.period}
                </span>
              </div>

              <h3 className="font-display font-medium text-lg text-neutral-900 dark:text-neutral-100 tracking-tight line-clamp-2 mb-1">
                {report.title}
              </h3>
              <p className="text-xs font-mono text-neutral-400 mb-4">
                {report.dateRangeLabel}
              </p>

              <div className="flex-1 flex flex-col justify-between">
                <div className="space-y-4 mb-6">
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 line-clamp-3 leading-relaxed">
                    {report.executiveSummary}
                  </p>
                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-neutral-100 dark:border-neutral-800">
                    <div>
                      <div className="font-display text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
                        {report.changesCount}
                      </div>
                      <div className="text-xs font-mono text-neutral-400">
                        Changes
                      </div>
                    </div>
                    <div>
                      <div className="font-display text-2xl font-medium tracking-tight text-red-600 dark:text-red-400">
                        {report.highImpactCount}
                      </div>
                      <div className="text-xs font-mono text-neutral-400">
                        High Impact
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-auto pt-2">
                  <Button
                    asChild
                    className="flex-1 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 text-xs font-medium dark:hover:bg-neutral-800"
                  >
                    <Link href={`/app/reports/${report.id}`}>View Report</Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleExport}
                    title="Export PDF"
                    className="h-9 w-9 rounded-lg border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-300"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
