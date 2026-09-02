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
          className="-ml-3 mb-2 text-muted-foreground"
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
            <Button onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" /> Export PDF
            </Button>
          }
        />
      </div>

      <div className="max-w-4xl mx-auto space-y-8 bg-card border rounded-lg p-6 sm:p-10 shadow-sm">
        <div className="text-center space-y-2 pb-8 border-b">
          <FileText className="h-12 w-12 mx-auto text-primary mb-4" />
          <h1 className="text-3xl font-bold tracking-tight">{report.title}</h1>
          <p className="text-muted-foreground">
            Reporting Period: {report.dateRangeLabel}
          </p>
        </div>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Executive Summary</h2>
          <p className="text-muted-foreground leading-relaxed">
            {report.executiveSummary}
          </p>
          <div className="grid grid-cols-3 gap-4 pt-4">
            <div className="bg-muted p-4 rounded-lg text-center">
              <div className="text-3xl font-bold">
                {report.competitorsCount}
              </div>
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Competitors
              </div>
            </div>
            <div className="bg-muted p-4 rounded-lg text-center">
              <div className="text-3xl font-bold">{report.changesCount}</div>
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Changes Detected
              </div>
            </div>
            <div className="bg-muted p-4 rounded-lg text-center">
              <div className="text-3xl font-bold text-destructive">
                {report.highImpactCount}
              </div>
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                High Impact
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Market Movements</h2>
          <div className="grid sm:grid-cols-2 gap-6">
            <Card className="shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-primary">
                  Pricing Trends
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {report.sections.pricingMovement}
                </p>
              </CardContent>
            </Card>
            <Card className="shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-primary">
                  Product Trajectory
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {report.sections.productMovement}
                </p>
              </CardContent>
            </Card>
            <Card className="shadow-none sm:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-primary">
                  Positioning Shifts
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {report.sections.positioningTrends}
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Key Highlights</h2>
          <div className="space-y-4">
            <div>
              <h3 className="font-medium mb-2 text-sm uppercase tracking-wider text-muted-foreground">
                Biggest Changes
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-sm">
                {report.sections.biggestChanges.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <h3 className="font-medium mb-2 text-sm uppercase tracking-wider text-green-600 dark:text-green-400">
                  Winners
                </h3>
                <ul className="list-disc pl-5 space-y-1 text-sm">
                  {report.sections.winners.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-medium mb-2 text-sm uppercase tracking-wider text-red-600 dark:text-red-400">
                  Emerging Threats
                </h3>
                <ul className="list-disc pl-5 space-y-1 text-sm">
                  {report.sections.threats.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4 pt-6 border-t">
          <h2 className="text-xl font-semibold">
            Recommended Strategic Actions
          </h2>
          <ul className="space-y-3">
            {report.sections.recommendedActions.map((action, i) => (
              <li
                key={i}
                className="flex gap-3 bg-primary/5 p-4 rounded-lg border border-primary/20"
              >
                <span className="flex items-center justify-center h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs font-bold shrink-0">
                  {i + 1}
                </span>
                <span className="text-sm font-medium">{action}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
