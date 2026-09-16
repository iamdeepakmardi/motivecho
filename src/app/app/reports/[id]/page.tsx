"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/mock-data/store";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Download, FileText } from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { format } from "date-fns";

export default function ReportDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { reports } = useAppStore();

  const report = reports.find((r) => r.id === id);

  if (!report) {
    return (
      <div className="text-center py-24">
        <h2 className="text-2xl font-semibold">Report not found</h2>
        <Button variant="link" onClick={() => router.push("/app/reports")}>
          Back to list
        </Button>
      </div>
    );
  }

  const handleExport = () => {
    toast.success("Preparing executive report export", {
      description: "Opening print-ready executive PDF view...",
    });
    window.open(`/api/reports/${report.id}/export?autoPrint=1`, "_blank");
  };

  return (
    <div className="space-y-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 mb-2 text-neutral-500 hover:text-neutral-900 rounded-lg dark:hover:text-neutral-100"
          asChild
        >
          <Link href="/app/reports">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Reports
          </Link>
        </Button>
        <PageHeader
          title={report.title}
          description={`Generated on ${format(new Date(report.createdAt), "MMMM d, yyyy")}`}
          action={
            <Button
              onClick={handleExport}
              className="rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 dark:hover:ring-neutral-800"
            >
              <Download className="mr-2 h-4 w-4" /> Export PDF
            </Button>
          }
        />
      </div>

      <div className="max-w-4xl mx-auto space-y-8 bg-white border border-neutral-200/80 rounded-2xl p-6 sm:p-10 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800">
        <div className="text-center space-y-2 pb-8 border-b border-neutral-200/80 dark:border-neutral-800">
          <div className="h-12 w-12 mx-auto rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-neutral-100 mb-4">
            <FileText className="h-6 w-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
            {report.title}
          </h1>
          <p className="text-xs font-mono text-neutral-500">
            Reporting Period: {report.dateRangeLabel}
          </p>
        </div>

        <section className="space-y-4">
          <h2 className="text-lg font-display font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
            Executive Summary
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            {report.executiveSummary}
          </p>
          <div className="grid grid-cols-3 gap-4 pt-2">
            <div className="bg-neutral-50/70 border border-neutral-200/60 p-4 rounded-xl text-center dark:bg-neutral-800/40 dark:border-neutral-800">
              <div className="text-3xl font-display font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
                {report.competitorsCount}
              </div>
              <div className="text-[11px] font-mono font-medium text-neutral-500 uppercase tracking-wider mt-0.5">
                Competitors
              </div>
            </div>
            <div className="bg-neutral-50/70 border border-neutral-200/60 p-4 rounded-xl text-center dark:bg-neutral-800/40 dark:border-neutral-800">
              <div className="text-3xl font-display font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
                {report.changesCount}
              </div>
              <div className="text-[11px] font-mono font-medium text-neutral-500 uppercase tracking-wider mt-0.5">
                Changes Detected
              </div>
            </div>
            <div className="bg-neutral-50/70 border border-neutral-200/60 p-4 rounded-xl text-center dark:bg-neutral-800/40 dark:border-neutral-800">
              <div className="text-3xl font-display font-semibold tracking-tight text-red-600 dark:text-red-400">
                {report.highImpactCount}
              </div>
              <div className="text-[11px] font-mono font-medium text-neutral-500 uppercase tracking-wider mt-0.5">
                High Impact
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-display font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
            Market Movements
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-neutral-200/80 bg-white dark:bg-neutral-900/60 dark:border-neutral-800 p-5 shadow-xs">
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-red-600 dark:text-red-400 mb-2">
                Pricing Trends
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {report.sections.pricingMovement}
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200/80 bg-white dark:bg-neutral-900/60 dark:border-neutral-800 p-5 shadow-xs">
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-2">
                Product Trajectory
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {report.sections.productMovement}
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200/80 bg-white dark:bg-neutral-900/60 dark:border-neutral-800 p-5 shadow-xs sm:col-span-2">
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2">
                Positioning Shifts
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {report.sections.positioningTrends}
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-display font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
            Key Highlights
          </h2>
          <div className="space-y-4">
            <div>
              <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-neutral-500 mb-2">
                Biggest Changes
              </h3>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-neutral-600 dark:text-neutral-400">
                {report.sections.biggestChanges.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/30 dark:bg-emerald-950/20 dark:border-emerald-800/40 p-4">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-2">
                  Winners
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
                  {report.sections.winners.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-red-200/80 bg-red-50/30 dark:bg-red-950/20 dark:border-red-800/40 p-4">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-red-700 dark:text-red-400 mb-2">
                  Emerging Threats
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
                  {report.sections.threats.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4 pt-6 border-t border-neutral-200/80 dark:border-neutral-800">
          <h2 className="text-lg font-display font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
            Recommended Strategic Actions
          </h2>
          <ul className="space-y-3">
            {report.sections.recommendedActions.map((action, i) => (
              <li
                key={i}
                className="flex items-start gap-3.5 bg-neutral-50/70 dark:bg-neutral-800/40 p-4 rounded-xl border border-neutral-200/70 dark:border-neutral-800"
              >
                <span className="flex items-center justify-center h-6 w-6 rounded-md bg-black text-white text-xs font-mono font-semibold shrink-0">
                  {i + 1}
                </span>
                <span className="text-sm font-medium text-neutral-800 dark:text-neutral-200 leading-relaxed pt-0.5">{action}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
