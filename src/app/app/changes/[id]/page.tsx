"use client";

import { use, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/mock-data/store";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  ExternalLink,
  ShieldAlert,
  FileText,
  CheckCircle2,
} from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { VisualDiffViewer } from "@/components/dashboard/VisualDiffViewer";

export default function ChangeDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { changes, competitors, markChangeReviewed } = useAppStore();

  const change = changes.find((c) => c.id === id);
  const comp = competitors.find((c) => c?.id === change?.competitorId);

  useEffect(() => {
    if (change && !change.reviewed) {
      markChangeReviewed(change.id);
    }
  }, [change, markChangeReviewed]);

  if (!change || !comp) {
    return (
      <div className="text-center py-24">
        <h2 className="text-2xl font-semibold">Change not found</h2>
        <Button variant="link" onClick={() => router.push("/app/changes")}>
          Back to list
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 mb-2 text-muted-foreground"
          asChild
        >
          <Link href="/app/changes">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Changes
          </Link>
        </Button>
        <PageHeader
          title={change.title}
          description={`Detected on ${format(new Date(change.detectedAt), "MMM d, yyyy 'at' h:mm a")} • ${comp.name}`}
          action={
            <Button asChild variant="outline">
              <a href={change.sourceUrl} target="_blank" rel="noreferrer">
                View Source <ExternalLink className="ml-2 h-4 w-4" />
              </a>
            </Button>
          }
        />
        <div className="flex gap-2 mt-2">
          <Badge
            variant={
              change.impact === "high"
                ? "destructive"
                : change.impact === "medium"
                  ? "secondary"
                  : "outline"
            }
            className="capitalize"
          >
            {change.impact} Impact
          </Badge>
          <Badge variant="outline" className="capitalize">
            {change.type}
          </Badge>
          {change.pagePath && (
            <Badge variant="secondary" className="font-mono">
              {change.pagePath}
            </Badge>
          )}
        </div>
      </div>

      {/* Visual Diff Comparison Viewer */}
      <VisualDiffViewer
        beforeUrl={change.beforeScreenshotUrl}
        afterUrl={change.afterScreenshotUrl}
        competitorName={comp.name}
        changeTitle={change.title}
        title={change.title}
        sourceUrl={change.sourceUrl}
        detectedAt={format(
          new Date(change.detectedAt),
          "MMM d, yyyy 'at' h:mm a",
        )}
      />

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-muted-foreground" />
                Text DOM Diff
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-md bg-red-500/10 dark:bg-red-900/20 p-4 border border-red-200 dark:border-red-900">
                  <div className="text-xs font-semibold text-red-600 dark:text-red-400 mb-2 uppercase tracking-wider">
                    Before
                  </div>
                  <p className="text-sm font-mono whitespace-pre-wrap">
                    {change.before}
                  </p>
                </div>
                <div className="rounded-md bg-green-500/10 dark:bg-green-900/20 p-4 border border-green-200 dark:border-green-900">
                  <div className="text-xs font-semibold text-green-600 dark:text-green-400 mb-2 uppercase tracking-wider">
                    After
                  </div>
                  <p className="text-sm font-mono whitespace-pre-wrap">
                    {change.after}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-muted-foreground" />
                Strategic Intelligence Brief
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold mb-1 text-primary">
                  What changed & AI Explanation
                </h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {change.aiExplanation}
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-1 text-primary">
                  Why It Matters
                </h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {change.whyItMatters}
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-1 text-primary">
                  Competitive Implication
                </h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {change.competitiveImplication}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="bg-primary/5 border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-primary" />
                Recommended Action
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-medium">{change.recommendedAction}</p>
              <div className="mt-6 pt-6 border-t border-primary/10">
                <Button className="w-full">Create Sales Play</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
