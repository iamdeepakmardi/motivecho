"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Activity,
  CheckCircle2,
  Clock,
  ExternalLink,
  Copy,
  Check,
  Camera,
  Layers,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDistanceToNow, format } from "date-fns";
import { toast } from "sonner";

interface SnapshotItem {
  id: string;
  pageType: string;
  url: string;
  rawHtmlHash: string;
  screenshotUrl?: string | null;
  scannedAt: string;
}

interface CrawlTelemetryFeedProps {
  domain: string;
  snapshots: SnapshotItem[];
}

export function CrawlTelemetryFeed({
  domain,
  snapshots,
}: CrawlTelemetryFeedProps) {
  const [selectedScreenshot, setSelectedScreenshot] = useState<string | null>(
    null,
  );
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    toast.success("Snapshot SHA-256 hash copied!");
    setTimeout(() => setCopiedHash(null), 2000);
  };

  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-sm font-semibold flex items-center gap-1.5">
          <Activity className="h-4 w-4 text-primary" />
          Crawl Execution Telemetry &amp; Snapshots ({snapshots.length})
        </h4>
        <p className="text-xs text-muted-foreground">
          Historical DOM capture checkpoints and visual hashes recorded by the
          24/7 Radar Vault engine.
        </p>
      </div>

      {snapshots.length === 0 ? (
        <div className="rounded-md border border-dashed py-12 text-center text-xs text-muted-foreground">
          <Clock className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50 animate-pulse" />
          No crawl runs recorded yet for {domain}. Trigger a live sync to
          capture the initial baseline checkpoint.
        </div>
      ) : (
        <div className="space-y-2">
          {snapshots.map((snap) => {
            const dateObj = new Date(snap.scannedAt);
            const timeAgo = formatDistanceToNow(dateObj, { addSuffix: true });
            const exactTime = format(dateObj, "MMM d, yyyy h:mm:ss a");

            return (
              <div
                key={snap.id}
                className="rounded-lg border bg-card/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:border-primary/40 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge
                      variant="outline"
                      className="text-[10px] uppercase font-mono tracking-wider bg-muted"
                    >
                      {snap.pageType}
                    </Badge>
                    <span className="font-mono text-[11px] font-medium truncate max-w-xs text-foreground">
                      {snap.url}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      • {timeAgo}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono">
                    <span className="truncate">
                      Hash: {snap.rawHtmlHash.slice(0, 20)}...
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyHash(snap.rawHtmlHash)}
                      className="hover:text-primary transition-colors inline-flex items-center"
                      title="Copy full SHA-256 hash"
                    >
                      {copiedHash === snap.rawHtmlHash ? (
                        <Check className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                    <span className="text-[10px] text-muted-foreground">
                      ({exactTime})
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {snap.screenshotUrl ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px] gap-1.5"
                      onClick={() =>
                        setSelectedScreenshot(snap.screenshotUrl || null)
                      }
                    >
                      <Camera className="h-3 w-3 text-primary" />
                      Screenshot
                    </Button>
                  ) : (
                    <Badge
                      variant="secondary"
                      className="text-[10px] text-muted-foreground"
                    >
                      DOM text-only
                    </Badge>
                  )}
                  <Badge
                    variant="outline"
                    className="text-[10px] text-emerald-600 border-emerald-500/20 bg-emerald-500/10"
                  >
                    <CheckCircle2 className="h-2.5 w-2.5 mr-1" />
                    Verified
                  </Badge>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Screenshot Lightbox Modal */}
      <Dialog
        open={Boolean(selectedScreenshot)}
        onOpenChange={(open) => !open && setSelectedScreenshot(null)}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold flex items-center gap-2">
              <Camera className="h-4 w-4 text-primary" />
              Captured Viewport Snapshot — {domain}
            </DialogTitle>
          </DialogHeader>
          <div className="mt-2 rounded-lg border bg-muted/40 overflow-hidden max-h-[70vh] overflow-y-auto">
            {selectedScreenshot && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={selectedScreenshot}
                alt={`Screenshot for ${domain}`}
                className="w-full h-auto object-contain"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
