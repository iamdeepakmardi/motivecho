"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Globe,
  RefreshCw,
  FileCode,
  Activity,
  History,
  Settings,
  ExternalLink,
  Pause,
  Play,
  Loader2,
  Sparkles,
  Zap,
} from "lucide-react";
import { DiscoveredRoutesList } from "./DiscoveredRoutesList";
import { CrawlTelemetryFeed } from "./CrawlTelemetryFeed";
import { SitemapDiscoveryModal } from "./SitemapDiscoveryModal";
import {
  GlobalDomainItem,
  GlobalDomainPageItem,
  GlobalTimelineItem,
} from "@/lib/services/vault";
import { formatDistanceToNow, format } from "date-fns";
import { toast } from "sonner";

interface SiteDetailsDrawerProps {
  domain: string | null;
  open: boolean;
  initialTab?: string;
  onOpenChange: (open: boolean) => void;
  onDomainUpdated?: () => void;
}

export function SiteDetailsDrawer({
  domain,
  open,
  initialTab = "sitemaps",
  onOpenChange,
  onDomainUpdated,
}: SiteDetailsDrawerProps) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);

  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    setActiveTab(initialTab);
  }

  const [domainData, setDomainData] = useState<{
    domainInfo: GlobalDomainItem | null;
    pages: GlobalDomainPageItem[];
    changes: GlobalTimelineItem[];
    snapshots: any[];
    stats: any;
  } | null>(null);

  const [isFetching, setIsFetching] = useState(false);
  const [isSyncingDomain, setIsSyncingDomain] = useState(false);
  const [sitemapModalOpen, setSitemapModalOpen] = useState(false);

  // Derived loading: if drawer is open for a domain but data is not yet loaded, or if manually fetching
  const isCurrentDomain = domainData?.domainInfo?.domain === domain;
  const isLoading = Boolean(open && domain && !isCurrentDomain) || isFetching;

  const fetchDomainDetails = useCallback(async (dom: string) => {
    setIsFetching(true);
    try {
      const res = await fetch(
        `/api/admin/vault/domains/${encodeURIComponent(dom)}`,
      );
      const json = await res.json();
      if (json.success && json.data) {
        setDomainData(json.data);
      } else {
        toast.error("Failed to load site details", { description: json.error });
      }
    } catch {
      toast.error("Error loading site details");
    } finally {
      setIsFetching(false);
    }
  }, []);

  useEffect(() => {
    if (!open || !domain) return;
    let ignore = false;

    fetch(`/api/admin/vault/domains/${encodeURIComponent(domain)}`)
      .then((res) => res.json())
      .then((json) => {
        if (!ignore) {
          if (json.success && json.data) {
            setDomainData(json.data);
          } else {
            toast.error("Failed to load site details", {
              description: json.error,
            });
          }
        }
      })
      .catch(() => {
        if (!ignore) {
          toast.error("Error loading site details");
        }
      });

    return () => {
      ignore = true;
    };
  }, [open, domain]);

  const handleSyncDomain = async () => {
    if (!domain) return;
    setIsSyncingDomain(true);
    toast.info(`Triggering multi-page sync for ${domain}...`);

    try {
      const res = await fetch(
        `/api/admin/vault/domains/${encodeURIComponent(domain)}/sync`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ maxPages: 6 }),
        },
      );
      const json = await res.json();
      if (json.success) {
        toast.success(`Sync finished for ${domain}!`, {
          description: json.message,
        });
        fetchDomainDetails(domain);
        onDomainUpdated?.();
      } else {
        toast.error("Sync failed", { description: json.error });
      }
    } catch {
      toast.error("Network error during domain sync");
    } finally {
      setIsSyncingDomain(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!domainData?.domainInfo) return;
    const current = domainData.domainInfo.status;
    const nextStatus = current === "active" ? "paused" : "active";

    try {
      const res = await fetch("/api/admin/vault/domains", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain, status: nextStatus }),
      });
      if (res.ok) {
        toast.success(
          `Domain ${nextStatus === "active" ? "Resumed" : "Paused"}`,
        );
        setDomainData((prev) =>
          prev
            ? {
                ...prev,
                domainInfo: prev.domainInfo
                  ? { ...prev.domainInfo, status: nextStatus }
                  : null,
              }
            : null,
        );
        onDomainUpdated?.();
      }
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setDomainData(null);
    }
    onOpenChange(nextOpen);
  };

  if (!domain) return null;

  const info = isCurrentDomain ? domainData?.domainInfo : null;

  return (
    <>
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl p-0 flex flex-col h-full bg-background border-l shadow-2xl"
        >
          {/* Header */}
          <SheetHeader className="p-4 sm:p-6 border-b bg-card/40 shrink-0">
            <div className="flex items-start justify-between gap-4 pr-6">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-muted border flex items-center justify-center overflow-hidden shrink-0">
                  {info?.logoUrl ? (
                    <Image
                      src={info.logoUrl}
                      alt={info.name || domain}
                      width={24}
                      height={24}
                      unoptimized
                      className="h-6 w-6 object-contain"
                    />
                  ) : (
                    <Globe className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
                <div>
                  <SheetTitle className="text-lg font-bold flex items-center gap-2 leading-none">
                    <span>{info?.name || domain}</span>
                    <Badge
                      variant={
                        info?.status === "active" ? "default" : "secondary"
                      }
                      className="text-[10px] capitalize"
                    >
                      {info?.status === "active" ? "● Active" : "Paused"}
                    </Badge>
                  </SheetTitle>
                  <SheetDescription className="text-xs font-mono text-muted-foreground mt-1 flex items-center gap-2">
                    <span>{domain}</span>
                    <a
                      href={`https://${domain}`}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-primary transition-colors inline-flex items-center gap-0.5"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    {info?.industry && (
                      <>
                        <span>•</span>
                        <span className="text-foreground/70 font-sans font-medium">
                          {info.industry}
                        </span>
                      </>
                    )}
                  </SheetDescription>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  size="sm"
                  variant="default"
                  onClick={handleSyncDomain}
                  disabled={isSyncingDomain || isLoading}
                  className="h-8 gap-1.5 text-xs font-medium"
                  title="Run multi-page sync for this domain"
                >
                  {isSyncingDomain ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>Sync Again</span>
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSitemapModalOpen(true)}
                  className="h-8 gap-1.5 text-xs"
                  title="Scan site.xml &amp; sitemaps"
                >
                  <FileCode className="h-3.5 w-3.5 text-primary" />
                  <span>site.xml</span>
                </Button>

                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 text-xs text-muted-foreground"
                  asChild
                >
                  <Link href={`/admin/vault/${encodeURIComponent(domain)}`}>
                    <ExternalLink className="h-3.5 w-3.5 mr-1" />
                    Full View
                  </Link>
                </Button>
              </div>
            </div>

            {/* Quick KPI Bar */}
            <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t">
              <div className="rounded-md bg-muted/40 p-2 text-center">
                <div className="text-[10px] text-muted-foreground uppercase font-mono">
                  Pages Discovered
                </div>
                <div className="text-base font-bold text-foreground">
                  {domainData?.pages.length || 0}
                </div>
              </div>
              <div className="rounded-md bg-muted/40 p-2 text-center">
                <div className="text-[10px] text-muted-foreground uppercase font-mono">
                  Changes Captured
                </div>
                <div className="text-base font-bold text-amber-500">
                  {domainData?.changes.length || info?.totalChangesCount || 0}
                </div>
              </div>
              <div className="rounded-md bg-muted/40 p-2 text-center">
                <div className="text-[10px] text-muted-foreground uppercase font-mono">
                  Last Scanned
                </div>
                <div className="text-xs font-semibold text-foreground truncate mt-0.5">
                  {info?.lastScannedAt
                    ? formatDistanceToNow(new Date(info.lastScannedAt), {
                        addSuffix: true,
                      })
                    : "Pending"}
                </div>
              </div>
            </div>
          </SheetHeader>

          {/* Body Tabs */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-2 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="text-xs">
                  Loading vault dossier for {domain}...
                </span>
              </div>
            ) : (
              <Tabs
                value={activeTab}
                onValueChange={(val) => setActiveTab(val)}
                className="w-full space-y-4"
              >
                <TabsList className="grid grid-cols-4 w-full h-9 bg-muted/60">
                  <TabsTrigger value="sitemaps" className="text-xs gap-1.5">
                    <FileCode className="h-3.5 w-3.5" />
                    <span>Pages &amp; Sitemaps</span>
                  </TabsTrigger>
                  <TabsTrigger value="telemetry" className="text-xs gap-1.5">
                    <Activity className="h-3.5 w-3.5" />
                    <span>Crawl Logs</span>
                  </TabsTrigger>
                  <TabsTrigger value="changes" className="text-xs gap-1.5">
                    <History className="h-3.5 w-3.5" />
                    <span>Changes ({domainData?.changes.length || 0})</span>
                  </TabsTrigger>
                  <TabsTrigger value="settings" className="text-xs gap-1.5">
                    <Settings className="h-3.5 w-3.5" />
                    <span>Settings</span>
                  </TabsTrigger>
                </TabsList>

                {/* Tab 1: Pages & Sitemaps */}
                <TabsContent value="sitemaps" className="mt-4">
                  <DiscoveredRoutesList
                    domain={domain}
                    pages={domainData?.pages || []}
                    onRefresh={() => fetchDomainDetails(domain)}
                  />
                </TabsContent>

                {/* Tab 2: Telemetry / Crawl Runs */}
                <TabsContent value="telemetry" className="mt-4">
                  <CrawlTelemetryFeed
                    domain={domain}
                    snapshots={domainData?.snapshots || []}
                  />
                </TabsContent>

                {/* Tab 3: Changes Feed */}
                <TabsContent value="changes" className="mt-4 space-y-3">
                  <div>
                    <h4 className="text-sm font-semibold flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-amber-500" />
                      Captured Vault Changes ({domainData?.changes.length || 0})
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      Full unmasked strategic diffs and competitor moves
                      recorded for {domain}.
                    </p>
                  </div>

                  {domainData?.changes.length === 0 ? (
                    <div className="rounded-md border border-dashed py-12 text-center text-xs text-muted-foreground">
                      No changes detected yet. The crawl engine runs comparisons
                      against prior snapshots on each scan.
                    </div>
                  ) : (
                    domainData?.changes.map((change) => (
                      <div
                        key={change.id}
                        className="rounded-lg border bg-card/60 p-3 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className="text-[10px] uppercase font-mono tracking-wider bg-muted"
                            >
                              {change.changeType}
                            </Badge>
                            <span className="font-semibold text-foreground text-sm">
                              {change.title}
                            </span>
                          </div>
                          <Badge
                            variant="outline"
                            className={`text-[10px] uppercase ${
                              change.impact === "high"
                                ? "text-rose-500 border-rose-500/20 bg-rose-500/10"
                                : change.impact === "medium"
                                  ? "text-amber-500 border-amber-500/20 bg-amber-500/10"
                                  : "text-blue-500 border-blue-500/20 bg-blue-500/10"
                            }`}
                          >
                            {change.impact} impact
                          </Badge>
                        </div>

                        <p className="text-muted-foreground text-xs leading-relaxed">
                          {change.aiExplanation}
                        </p>

                        {(change.beforeSnippet || change.afterSnippet) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                            {change.beforeSnippet && (
                              <div className="rounded border border-rose-500/20 bg-rose-500/5 p-2 text-rose-600 dark:text-rose-400">
                                <span className="text-[9px] uppercase tracking-wider block font-sans font-semibold mb-1 opacity-70">
                                  Before
                                </span>
                                {change.beforeSnippet}
                              </div>
                            )}
                            {change.afterSnippet && (
                              <div className="rounded border border-emerald-500/20 bg-emerald-500/5 p-2 text-emerald-600 dark:text-emerald-400">
                                <span className="text-[9px] uppercase tracking-wider block font-sans font-semibold mb-1 opacity-70">
                                  After
                                </span>
                                {change.afterSnippet}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="text-[10px] text-muted-foreground pt-1 flex items-center justify-between">
                          <span>
                            Detected{" "}
                            {format(
                              new Date(change.detectedAt),
                              "MMM d, yyyy h:mm a",
                            )}
                          </span>
                          <span className="font-mono">{change.pageType}</span>
                        </div>
                      </div>
                    ))
                  )}
                </TabsContent>

                {/* Tab 4: Settings */}
                <TabsContent
                  value="settings"
                  className="mt-4 space-y-4 text-xs"
                >
                  <div className="rounded-lg border bg-card/60 p-4 space-y-3">
                    <h5 className="font-semibold text-sm">Tracking Status</h5>
                    <p className="text-muted-foreground">
                      Pause or resume background automated monitoring for this
                      site.
                    </p>
                    <Button
                      variant={
                        info?.status === "active" ? "outline" : "default"
                      }
                      size="sm"
                      onClick={handleToggleStatus}
                      className="gap-1.5"
                    >
                      {info?.status === "active" ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          Pause Tracking
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 text-emerald-500" />
                          Resume Tracking
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="rounded-lg border bg-card/60 p-4 space-y-2">
                    <h5 className="font-semibold text-sm">
                      Monitoring Frequency
                    </h5>
                    <p className="text-muted-foreground">
                      Current frequency:{" "}
                      <span className="font-semibold text-foreground capitalize">
                        {info?.monitoringFrequency || "daily"}
                      </span>
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Continuous background workers crawl sitemaps and pages
                      according to this cadence.
                    </p>
                  </div>
                </TabsContent>
              </Tabs>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Dedicated Sitemap Scanner Modal */}
      <SitemapDiscoveryModal
        domain={domain}
        open={sitemapModalOpen}
        onOpenChange={setSitemapModalOpen}
        onSuccess={() => fetchDomainDetails(domain)}
      />
    </>
  );
}
