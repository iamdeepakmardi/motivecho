"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Crown,
  CheckCircle2,
  Sparkles,
  History,
  Eye,
  Zap,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";

interface PaywallModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  domainName?: string;
  lockedCount?: number;
}

export function PaywallModal({
  open,
  onOpenChange,
  domainName,
  lockedCount,
}: PaywallModalProps) {
  const handleUpgrade = () => {
    toast.success("Coming Soon!", {
      description:
        "Radar Vault Pro is launching soon. You've been added to priority early access!",
      duration: 5000,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden border-primary/30 shadow-2xl bg-gradient-to-b from-card to-background">
        {/* Glow Header */}
        <div className="relative p-6 pb-5 bg-gradient-to-br from-amber-500/15 via-primary/10 to-transparent border-b">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30 text-xs font-semibold">
              <Crown className="h-3.5 w-3.5 fill-current" />
              <span>RADAR VAULT PRO</span>
            </div>
            <Badge variant="outline" className="text-xs font-mono">
              $49 / month
            </Badge>
          </div>

          <DialogHeader className="mt-3 text-left">
            <DialogTitle className="text-2xl font-bold tracking-tight text-foreground">
              Unlock Full Competitive History
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground mt-1">
              {domainName && lockedCount
                ? `Unlock ${lockedCount} past recorded changes for ${domainName} and complete 1-year historical intelligence across all competitors.`
                : "Unlock up to 1 year of pre-recorded competitive moves, visual snapshot diffs, and strategic timeline dossiers."}
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Feature List */}
        <div className="p-6 space-y-4">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 text-primary">
                <History className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold">
                  365-Day Historical Timeline
                </div>
                <div className="text-xs text-muted-foreground">
                  See what competitors launched, tested, or removed before you
                  even started tracking them.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0 text-amber-500">
                <Eye className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold">
                  Side-by-Side Visual Diffs & Snapshots
                </div>
                <div className="text-xs text-muted-foreground">
                  Access pixel-perfect full-page snapshot comparisons across all
                  past marketing and pricing iterations.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0 text-emerald-500">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold">
                  AI Deep Dossier & Strategic Moves
                </div>
                <div className="text-xs text-muted-foreground">
                  Executive summaries synthesizing pricing trends, hidden feature
                  launches, and market positioning moves.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-purple-500/10 flex items-center justify-center shrink-0 text-purple-500">
                <Zap className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold">
                  Continuous Hourly Global Radar
                </div>
                <div className="text-xs text-muted-foreground">
                  Silent 24/7 background crawls of 100+ high-profile tech and SaaS
                  domains with instant notifications.
                </div>
              </div>
            </div>
          </div>

          {/* Social Proof Banner */}
          <div className="rounded-lg bg-muted/50 border p-3 flex items-center gap-3 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
            <span>
              Trusted by product strategists, founders, and growth leads
              monitoring their markets in real time.
            </span>
          </div>

          {/* CTA Buttons */}
          <div className="pt-2 flex flex-col sm:flex-row gap-2">
            <Button
              className="flex-1 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-semibold shadow-lg shadow-amber-500/20"
              onClick={handleUpgrade}
            >
              <Crown className="mr-2 h-4 w-4 fill-current" />
              Upgrade to Vault Pro — $49/mo
            </Button>
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Maybe Later
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
