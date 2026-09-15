"use client";

import { use, useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/mock-data/store";
import { Change, Competitor } from "@/lib/mock-data/types";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  ExternalLink,
  ShieldAlert,
  FileText,
  CheckCircle2,
  Loader2,
  Sparkles,
  Zap,
  Copy,
  Check,
  Send,
  Share2,
} from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { toast } from "sonner";
import { VisualDiffViewer, ChangeTimelineEvent } from "@/components/dashboard/VisualDiffViewer";

export default function ChangeDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { changes, competitors, markChangeReviewed } = useAppStore();

  const [directChange, setDirectChange] = useState<Change | null>(null);
  const [directComp, setDirectComp] = useState<Competitor | null>(null);
  const [loadingDirect, setLoadingDirect] = useState(true);
  const [dispatchingSlack, setDispatchingSlack] = useState(false);
  const [copiedBattlecard, setCopiedBattlecard] = useState(false);

  const storedChange = changes.find((c) => c.id === id);
  const change = storedChange || directChange;
  const storedComp = competitors.find((c) => c?.id === change?.competitorId);
  const comp = storedComp || directComp;

  const handlePushSlack = async () => {
    if (!change) return;
    setDispatchingSlack(true);
    try {
      const res = await fetch(`/api/changes/${change.id}/dispatch-slack`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Battlecard pushed to Slack!", {
          description: "Posted directly to your configured sales channel.",
        });
      } else {
        toast.error("Slack dispatch failed", {
          description: data.error || "Please check your Slack settings.",
        });
      }
    } catch {
      toast.error("Network error pushing to Slack.");
    } finally {
      setDispatchingSlack(false);
    }
  };

  const handleCopyBattlecard = async () => {
    if (!change || !comp) return;
    const battlecardMarkdown = `⚔️ MOTIVECHO SALES BATTLECARD
Competitor: ${comp.name} (${comp.domain})
Detected Move: ${change.title}
Threat Score: ${change.threatScore || 85}/100

🧠 MOTIVE DECODED:
${change.motiveDecoded || change.whyItMatters}

🎯 SALES COUNTER-SCRIPT & OBJECTION PLAY:
${change.salesCounterScript || change.recommendedAction}

🛡️ RECOMMENDED COUNTER-MOVE:
${change.counterMove || change.recommendedAction}

Inspect Battlecard: ${window.location.origin}/battlecards/${change.id}`;

    try {
      await navigator.clipboard.writeText(battlecardMarkdown);
      setCopiedBattlecard(true);
      toast.success("Battlecard copied to clipboard!", {
        description: "Formatted for Slack, email, or CRM deal notes.",
      });
      setTimeout(() => setCopiedBattlecard(false), 2000);
    } catch {
      toast.error("Failed to copy to clipboard.");
    }
  };

  // Sibling changes for this competitor to power date selector
  const siblingChanges: ChangeTimelineEvent[] = useMemo(() => {
    if (!change) return [];
    const compChanges = changes
      .filter((c) => c.competitorId === change.competitorId)
      .sort(
        (a, b) =>
          new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
      );

    const sourceList = compChanges.length > 0 ? compChanges : [change];

    return sourceList.map((c, idx, arr) => {
      const fallbackBefore =
        c.beforeScreenshotUrl ||
        arr[idx + 1]?.afterScreenshotUrl ||
        arr[idx + 1]?.beforeScreenshotUrl;

      return {
        id: c.id,
        detectedAt: c.detectedAt,
        title: c.title,
        type: c.type,
        impact: c.impact,
        beforeScreenshotUrl: fallbackBefore,
        afterScreenshotUrl: c.afterScreenshotUrl,
        aiExplanation: c.aiExplanation,
        pagePath: c.pagePath,
      };
    });
  }, [changes, change]);

  // If not found in memory store, fetch directly from backend API
  useEffect(() => {
    let active = true;
    // Navigation from the Changes list already has both records in the shared
    // workspace store, so avoid repeating authenticated API requests.
    if (storedChange && storedComp) {
      return;
    }

    if (id) {
      fetch(`/api/changes/${id}`)
        .then((r) => r.json())
        .then((data) => {
          if (!active) return;
          if (data.success && data.data) {
            setDirectChange(data.data);
            if (data.data.competitorId) {
              fetch(`/api/competitors/${data.data.competitorId}`)
                .then((cr) => cr.json())
                .then((cdata) => {
                  if (!active) return;
                  if (cdata.success && cdata.data) {
                    setDirectComp(cdata.data);
                  }
                })
                .catch(() => {});
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingDirect(false);
        });
    }
    return () => {
      active = false;
    };
  }, [id, storedChange, storedComp]);

  useEffect(() => {
    if (change && !change.reviewed) {
      markChangeReviewed(change.id);
    }
  }, [change, markChangeReviewed]);

  if (loadingDirect && (!change || !comp)) {
    return (
      <div className="flex flex-col items-center justify-center py-28 space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading change details...</p>
      </div>
    );
  }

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
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" className="gap-1.5 font-medium">
                <Link href={`/battlecards/${change.id}`} target="_blank">
                  <Zap className="h-3.5 w-3.5" />
                  Open Battlecard
                  <ExternalLink className="h-3 w-3 ml-0.5" />
                </Link>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyBattlecard}
                className="gap-1.5 text-xs"
              >
                {copiedBattlecard ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedBattlecard ? "Copied" : "Copy"}
              </Button>
              <Button
                size="sm"
                onClick={handlePushSlack}
                disabled={dispatchingSlack}
                className="gap-1.5 text-xs bg-[#4A154B] hover:bg-[#611f69] text-white border-none"
              >
                {dispatchingSlack ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Slack
              </Button>
              <Button asChild variant="ghost" size="sm">
                <a href={change.sourceUrl} target="_blank" rel="noreferrer">
                  Source <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                </a>
              </Button>
            </div>
          }
        />
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <Badge
            variant="outline"
            className={`font-semibold uppercase tracking-wider text-xs px-2.5 py-0.5 ${
              (change.threatScore || 85) > 75
                ? "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                : (change.threatScore || 60) > 40
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            }`}
          >
            <ShieldAlert className="h-3 w-3 mr-1 inline" />
            Threat: {change.threatScore || (change.impact === "high" ? 88 : change.impact === "medium" ? 62 : 35)}/100
          </Badge>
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

      {/* Visual Diff Comparison Viewer with Split Slider & Date Timeline */}
      <VisualDiffViewer
        beforeUrl={change.beforeScreenshotUrl || siblingChanges.find((s) => s.id === change.id)?.beforeScreenshotUrl}
        afterUrl={change.afterScreenshotUrl}
        competitorName={comp.name}
        changeTitle={change.title}
        title={change.title}
        sourceUrl={change.sourceUrl}
        detectedAt={change.detectedAt}
        changeEvents={siblingChanges}
        selectedChangeId={change.id}
        onSelectChangeId={(targetId) => {
          if (targetId !== change.id) {
            router.push(`/app/changes/${targetId}`);
          }
        }}
      />

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileText className="h-5 w-5 text-primary" />
                  Text DOM Diff (Semantic Changes)
                </CardTitle>
                <div className="flex items-center gap-2 text-xs">
                  <Badge variant="outline" className="text-red-500 border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/30">
                    -{change.before.split("\n").filter(Boolean).length} removals
                  </Badge>
                  <Badge variant="outline" className="text-emerald-500 border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/30">
                    +{change.after.split("\n").filter(Boolean).length} additions
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Before Box */}
                <div className="rounded-lg bg-red-500/5 dark:bg-red-950/20 border border-red-200/80 dark:border-red-900/50 overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-1.5 bg-red-500/10 dark:bg-red-900/30 border-b border-red-200/80 dark:border-red-900/50">
                    <span className="text-[11px] font-semibold text-red-600 dark:text-red-400 uppercase tracking-wider">
                      Previous Baseline Snapshot
                    </span>
                    <Badge variant="outline" className="text-[10px] text-red-600 dark:text-red-400 border-red-300">
                      Before
                    </Badge>
                  </div>
                  <div className="p-3 max-h-80 overflow-y-auto font-mono text-xs text-neutral-800 dark:text-neutral-200 space-y-1 scrollbar-thin">
                    {change.before.split("\n").filter(Boolean).length > 0 ? (
                      change.before
                        .split("\n")
                        .filter(Boolean)
                        .map((line, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2 bg-red-500/10 dark:bg-red-900/20 px-2 py-1 rounded text-red-700 dark:text-red-300"
                          >
                            <span className="text-[10px] text-red-400 select-none shrink-0 font-sans">
                              -
                            </span>
                            <span className="break-words leading-relaxed">{line}</span>
                          </div>
                        ))
                    ) : (
                      <p className="text-muted-foreground italic text-xs p-2">
                        No previous baseline content recorded.
                      </p>
                    )}
                  </div>
                </div>

                {/* After Box */}
                <div className="rounded-lg bg-emerald-500/5 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50 overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-1.5 bg-emerald-500/10 dark:bg-emerald-900/30 border-b border-emerald-200/80 dark:border-emerald-900/50">
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                      Current Live Detected Update
                    </span>
                    <Badge className="text-[10px] bg-emerald-600 text-white">
                      After
                    </Badge>
                  </div>
                  <div className="p-3 max-h-80 overflow-y-auto font-mono text-xs text-neutral-800 dark:text-neutral-200 space-y-1 scrollbar-thin">
                    {change.after.split("\n").filter(Boolean).length > 0 ? (
                      change.after
                        .split("\n")
                        .filter(Boolean)
                        .map((line, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2 bg-emerald-500/10 dark:bg-emerald-900/20 px-2 py-1 rounded text-emerald-700 dark:text-emerald-300"
                          >
                            <span className="text-[10px] text-emerald-500 select-none shrink-0 font-sans">
                              +
                            </span>
                            <span className="break-words leading-relaxed">{line}</span>
                          </div>
                        ))
                    ) : (
                      <p className="text-muted-foreground italic text-xs p-2">
                        No modified lines detected.
                      </p>
                    )}
                  </div>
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
              {/* Motive Decoded Callout */}
              <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 dark:bg-purple-950/20 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                  <Sparkles className="h-4 w-4" />
                  Competitor Motive Decoded (The &quot;Why&quot;)
                </div>
                <p className="text-sm font-medium text-foreground leading-relaxed">
                  {change.motiveDecoded ||
                    `${comp.name} executed this move to address pipeline velocity and reposition their offering against agile competitors.`}
                </p>
              </div>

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

        {/* Right Column: Turnkey Sales Battlecard & Objection Handling */}
        <div className="space-y-6">
          <Card className="border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/20 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base text-emerald-600 dark:text-emerald-400">
                  <Zap className="h-5 w-5" />
                  Sales Counter-Script
                </CardTitle>
                <Badge className="bg-emerald-600 text-white text-[10px]">
                  Turnkey Play
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3.5 rounded-xl border border-emerald-500/20 bg-background/90 space-y-2 shadow-inner">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                  AE Talking Points & Objection Handler
                </span>
                <p className="text-xs md:text-sm font-medium italic text-foreground leading-relaxed">
                  &ldquo;
                  {change.salesCounterScript ||
                    `When the prospect mentions ${comp.name}'s update, highlight that our solution provides enterprise durability, compliance guarantees, and direct support without unbundled fees.`}
                  &rdquo;
                </p>
              </div>

              <div>
                <h5 className="text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Strategic Counter-Move
                </h5>
                <p className="text-xs text-foreground font-medium leading-relaxed">
                  {change.counterMove || change.recommendedAction}
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-emerald-500/20">
                <Button
                  size="sm"
                  className="w-full text-xs gap-1.5 bg-[#4A154B] hover:bg-[#611f69] text-white border-none shadow-sm"
                  onClick={handlePushSlack}
                  disabled={dispatchingSlack}
                >
                  {dispatchingSlack ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Push Battlecard to Slack
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs gap-1.5"
                  onClick={handleCopyBattlecard}
                >
                  {copiedBattlecard ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedBattlecard ? "Copied to Clipboard!" : "Copy Battlecard Markdown"}
                </Button>

                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full text-xs gap-1.5"
                  asChild
                >
                  <Link href={`/battlecards/${change.id}`} target="_blank">
                    <Share2 className="h-3.5 w-3.5" />
                    Open Public Shareable Battlecard
                    <ExternalLink className="h-3 w-3 ml-auto opacity-70" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
