"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Copy, Check, Share2, Send, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface BattlecardClientActionsProps {
  changeId: string;
  competitorName: string;
  headline: string;
  motive: string;
  script: string;
}

export function BattlecardClientActions({
  changeId,
  competitorName,
  headline,
  motive,
  script,
}: BattlecardClientActionsProps) {
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [dispatchingSlack, setDispatchingSlack] = useState(false);

  const handleCopyBattlecard = async () => {
    const battlecardMarkdown = `⚔️ MOTIVECHO SALES BATTLECARD
Competitor: ${competitorName}
Detected Move: ${headline}

🧠 MOTIVE DECODED:
${motive}

🎯 SALES COUNTER-SCRIPT & OBJECTION PLAY:
${script}

Inspect live battlecard: ${window.location.href}`;

    try {
      await navigator.clipboard.writeText(battlecardMarkdown);
      setCopiedText(true);
      toast.success("Battlecard copied to clipboard!", {
        description: "Formatted for Slack, email, or CRM deal notes.",
      });
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      toast.error("Failed to copy to clipboard.");
    }
  };

  const handleShareLink = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${competitorName} Battlecard: ${headline}`,
          text: `Sales Battlecard and Motive Intelligence for ${competitorName}`,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setCopiedLink(true);
        toast.success("Battlecard link copied to clipboard!");
        setTimeout(() => setCopiedLink(false), 2000);
      }
    } catch {
      // User cancelled share or clipboard error
    }
  };

  const handlePushSlack = async () => {
    setDispatchingSlack(true);
    try {
      const res = await fetch(`/api/changes/${changeId}/dispatch-slack`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Battlecard dispatched to Slack!", {
          description: "Posted directly to your configured Slack channel.",
        });
      } else if (res.status === 401) {
        toast.info("Log in to your workspace to push directly to Slack.");
      } else {
        toast.error("Slack dispatch failed", {
          description: data.error || "Please verify your Slack settings.",
        });
      }
    } catch {
      toast.error("Network error pushing to Slack.");
    } finally {
      setDispatchingSlack(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={handleCopyBattlecard}
        className="h-8 text-xs gap-1.5 rounded-lg border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-200"
      >
        {copiedText ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <Copy className="h-3.5 w-3.5 text-neutral-500" />
        )}
        {copiedText ? "Copied!" : "Copy Battlecard"}
      </Button>

      <Button
        variant="outline"
        size="sm"
        onClick={handleShareLink}
        className="h-8 text-xs gap-1.5 rounded-lg border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-200"
      >
        {copiedLink ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <Share2 className="h-3.5 w-3.5 text-neutral-500" />
        )}
        {copiedLink ? "Link Copied!" : "Share Link"}
      </Button>

      <Button
        size="sm"
        onClick={handlePushSlack}
        disabled={dispatchingSlack}
        className="h-8 text-xs gap-1.5 rounded-lg border border-neutral-900 bg-neutral-900 hover:bg-neutral-800 text-white shadow-xs hidden sm:inline-flex dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
      >
        {dispatchingSlack ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Send className="h-3.5 w-3.5" />
        )}
        Push to Slack
      </Button>
    </div>
  );
}
