"use client";

import { useState } from "react";
import {
  FileCode,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Globe,
  ArrowRight,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

interface SitemapDiscoveryModalProps {
  domain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function SitemapDiscoveryModal({
  domain,
  open,
  onOpenChange,
  onSuccess,
}: SitemapDiscoveryModalProps) {
  const [customSitemap, setCustomSitemap] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<{
    count: number;
    routes: Array<{ path: string; pageType: string; priority: number }>;
  } | null>(null);

  const defaultLocations = [
    `https://${domain}/robots.txt`,
    `https://${domain}/sitemap.xml`,
    `https://${domain}/site.xml`,
    `https://${domain}/sitemap_index.xml`,
    `https://${domain}/pages-sitemap.xml`,
  ];

  const handleScanSitemap = async () => {
    setIsScanning(true);
    setScanResult(null);
    toast.info(`Scanning sitemap.xml and site.xml for ${domain}...`);

    try {
      const res = await fetch(
        `/api/admin/vault/domains/${encodeURIComponent(domain)}/sitemap`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customSitemapUrl: customSitemap.trim() || undefined,
          }),
        },
      );
      const json = await res.json();
      if (json.success && json.data) {
        setScanResult({
          count: json.data.count || json.data.routes?.length || 0,
          routes: json.data.routes || [],
        });
        toast.success(`Discovered ${json.data.count} routes from site.xml/sitemaps!`);
        onSuccess?.();
      } else {
        toast.error("Sitemap discovery failed", { description: json.error });
      }
    } catch {
      toast.error("Network error during sitemap scan");
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileCode className="h-5 w-5 text-primary" />
            Scan site.xml &amp; Sitemap Feeds
          </DialogTitle>
          <DialogDescription className="text-xs">
            Automatically inspect XML sitemaps, robots.txt, and site.xml endpoints
            for {domain} to populate the Radar Vault page index.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Standard XML Feeds Checked
            </Label>
            <div className="rounded-md border bg-muted/40 p-2.5 space-y-1 font-mono text-[11px] text-muted-foreground">
              {defaultLocations.map((loc) => (
                <div key={loc} className="flex items-center gap-1.5 truncate">
                  <span className="text-primary/70">●</span>
                  <span className="truncate">{loc}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="custom-sitemap" className="text-xs">
              Custom site.xml / sitemap URL (optional)
            </Label>
            <Input
              id="custom-sitemap"
              placeholder={`e.g. /site.xml or https://${domain}/custom-sitemap.xml`}
              value={customSitemap}
              onChange={(e) => setCustomSitemap(e.target.value)}
              className="text-xs font-mono"
            />
            <p className="text-[11px] text-muted-foreground">
              Provide an explicit path or URL if the site uses a custom XML endpoint.
            </p>
          </div>

          {scanResult && (
            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-emerald-600">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Discovered {scanResult.count} routes successfully!</span>
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1 font-mono text-[11px] text-foreground/80 pr-1">
                {scanResult.routes.slice(0, 10).map((r) => (
                  <div key={r.path} className="flex items-center justify-between">
                    <span className="truncate">{r.path}</span>
                    <Badge variant="outline" className="text-[9px] uppercase">
                      {r.pageType}
                    </Badge>
                  </div>
                ))}
                {scanResult.routes.length > 10 && (
                  <div className="text-muted-foreground text-[10px]">
                    + {scanResult.routes.length - 10} more routes registered
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            {scanResult ? "Done" : "Cancel"}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleScanSitemap}
            disabled={isScanning}
            className="gap-1.5"
          >
            {isScanning ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Scanning Sitemaps...
              </>
            ) : (
              <>
                <Search className="h-3.5 w-3.5" />
                Discover Routes
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
