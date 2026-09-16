"use client";

import { use, useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { toast } from "sonner";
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
  Code2,
  ChevronDown,
} from "lucide-react";
import { useAppStore } from "@/lib/mock-data/store";
import { Change, Competitor } from "@/lib/mock-data/types";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
      toast.success("Battlecard copied to clipboard", {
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

  useEffect(() => {
    let active = true;
    if (storedChange && storedComp) return;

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
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <p className="text-xs text-muted-foreground">Loading change diff...</p>
      </div>
    );
  }

  if (!change || !comp) {
    return (
      <div className="text-center py-24 space-y-3">
        <h2 className="text-xl font-semibold">Change not found</h2>
        <Button variant="outline" size="sm" onClick={() => router.push("/app/changes")}>
          Back to list
        </Button>
      </div>
    );
  }

  const beforeLines = change.before ? change.before.split("\n").filter(Boolean) : [];
  const afterLines = change.after ? change.after.split("\n").filter(Boolean) : [];

  return (
    <div className="space-y-6">
      {/* Back Link & Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 mb-2 text-muted-foreground hover:text-foreground h-8 text-xs"
          asChild
        >
          <Link href="/app/changes">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Changes
          </Link>
        </Button>

        <PageHeader
          title={change.title}
          description={`Detected on ${format(new Date(change.detectedAt), "MMM d, yyyy 'at' h:mm a")} • ${comp.name}`}
          action={
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={handleCopyBattlecard}
                className="gap-1.5 text-xs font-semibold"
              >
                {copiedBattlecard ? (
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedBattlecard ? "Copied" : "Copy Battlecard"}
              </Button>

              <Button asChild variant="outline" size="sm" className="h-9 text-xs">
                <Link href={`/battlecards/${change.id}`} target="_blank">
                  <Share2 className="h-3.5 w-3.5 mr-1" />
                  Battlecard Link
                </Link>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={handlePushSlack}
                disabled={dispatchingSlack}
                className="h-9 text-xs"
              >
                {dispatchingSlack ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5 mr-1" />
                )}
                Slack
              </Button>

              {change.sourceUrl && (
                <Button asChild variant="ghost" size="sm" className="h-9 text-xs">
                  <a href={change.sourceUrl} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              )}
            </div>
          }
        />

        <div className="flex items-center gap-2 mt-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border capitalize ${
              change.impact === "high"
                ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50"
                : change.impact === "medium"
                  ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50"
                  : "bg-neutral-100 text-neutral-700 border border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700"
            }`}
          >
            {change.type} • {change.impact} impact
          </span>
          {change.pagePath && (
            <span className="text-xs font-mono text-neutral-400 dark:text-neutral-500">
              {change.pagePath}
            </span>
          )}
        </div>
      </div>

      {/* Strategic Executive Summary: Motive Decoded (Purple theme from design.md) */}
      <div className="rounded-2xl border border-purple-200 bg-purple-50/40 p-5 md:p-6 space-y-3 dark:border-purple-900/50 dark:bg-purple-950/20 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-purple-700 dark:text-purple-300">
          <Sparkles className="h-4 w-4" />
          Competitor Motive Decoded
        </div>
        <p className="text-sm md:text-base font-medium text-neutral-900 dark:text-neutral-100 leading-relaxed">
          {change.motiveDecoded ||
            `${comp.name} executed this move to address pipeline velocity and reposition their offering against agile market competitors.`}
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 text-xs border-t border-purple-200/60 dark:border-purple-900/40">
          <div>
            <span className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-0.5">
              Why It Matters
            </span>
            <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {change.whyItMatters}
            </p>
          </div>
          <div>
            <span className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-0.5">
              Competitive Implication
            </span>
            <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {change.competitiveImplication}
            </p>
          </div>
        </div>
      </div>

      {/* Visual Diff Comparison Viewer */}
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

      {/* Actionable Sales Battlecard & Objection Handler (Amber theme from design.md) */}
      <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-5 md:p-6 space-y-4 dark:border-amber-900/50 dark:bg-amber-950/20 shadow-xs">
        <div className="pb-3 border-b border-amber-200/60 dark:border-amber-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-600" />
              Turnkey Sales Counter-Script
            </h3>
            <p className="text-xs text-amber-700 dark:text-amber-300/80 mt-0.5">
              Direct talking points for sales reps handling customer inquiries
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleCopyBattlecard}
            className="h-8 text-xs gap-1 border-amber-300 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:text-amber-200 dark:hover:bg-amber-900/40 shrink-0"
          >
            {copiedBattlecard ? (
              <Check className="h-3 w-3 text-emerald-600" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            Copy Script
          </Button>
        </div>
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-amber-200/80 bg-white/90 text-xs md:text-sm font-medium italic text-neutral-900 dark:bg-neutral-900/90 dark:text-neutral-100 dark:border-amber-900/40 leading-relaxed shadow-2xs">
            &ldquo;
            {change.salesCounterScript ||
              `When the prospect mentions ${comp.name}'s update, highlight that our solution provides enterprise durability, compliance guarantees, and direct support without unbundled fees.`}
            &rdquo;
          </div>

          <div>
            <span className="text-[11px] font-mono font-semibold text-amber-800 dark:text-amber-300 uppercase tracking-wider block mb-1">
              Strategic Counter-Move
            </span>
            <p className="text-xs text-neutral-700 dark:text-neutral-300 font-medium leading-relaxed">
              {change.counterMove || change.recommendedAction}
            </p>
          </div>
        </div>
      </div>

      {/* Collapsible Technical Details (Text DOM Diff) */}
      <details className="group border border-neutral-200/80 rounded-2xl bg-white p-4 shadow-xs transition-all dark:bg-neutral-900/50 dark:border-neutral-800">
        <summary className="flex items-center justify-between cursor-pointer text-xs font-semibold text-muted-foreground hover:text-foreground list-none select-none">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-primary" />
            <span>Technical Details &amp; Semantic DOM Diff</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-normal">
              -{beforeLines.length} / +{afterLines.length} lines
            </span>
            <ChevronDown className="h-3.5 w-3.5 group-open:rotate-180 transition-transform" />
          </div>
        </summary>

        <div className="mt-4 pt-4 border-t space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono">
            {/* Before Box */}
            <div className="rounded-lg bg-red-500/5 dark:bg-red-950/20 border border-red-200/80 dark:border-red-900/50 p-3">
              <div className="text-[11px] font-semibold text-red-600 dark:text-red-400 mb-2">
                Previous Baseline Snapshot
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1 text-[11px]">
                {beforeLines.length > 0 ? (
                  beforeLines.map((line, idx) => (
                    <div key={idx} className="text-red-700 dark:text-red-300 break-words">
                      - {line}
                    </div>
                  ))
                ) : (
                  <span className="italic text-muted-foreground">No previous baseline text.</span>
                )}
              </div>
            </div>

            {/* After Box */}
            <div className="rounded-lg bg-emerald-500/5 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50 p-3">
              <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mb-2">
                Current Live Detected Update
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1 text-[11px]">
                {afterLines.length > 0 ? (
                  afterLines.map((line, idx) => (
                    <div key={idx} className="text-emerald-700 dark:text-emerald-300 break-words">
                      + {line}
                    </div>
                  ))
                ) : (
                  <span className="italic text-muted-foreground">No modified text lines detected.</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </details>
    </div>
  );
}
