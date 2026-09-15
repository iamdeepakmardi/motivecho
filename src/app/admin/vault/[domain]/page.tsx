"use client";

import { useState, useEffect, useCallback, use } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Globe,
  RefreshCw,
  FileCode,
  Activity,
  History,
  ExternalLink,
  Pause,
  Play,
  Loader2,
  Sparkles,
  Zap,
} from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DiscoveredRoutesList } from "../components/DiscoveredRoutesList";
import { CrawlTelemetryFeed } from "../components/CrawlTelemetryFeed";
import { SitemapDiscoveryModal } from "../components/SitemapDiscoveryModal";
import {
  GlobalDomainItem,
  GlobalDomainPageItem,
  GlobalTimelineItem,
} from "@/lib/services/vault";
import { formatDistanceToNow, format } from "date-fns";
import { toast } from "sonner";

export default function AdminDomainDossierPage({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const { domain: rawDomain } = use(params);
  const domain = decodeURIComponent(rawDomain).toLowerCase().trim();

  const [domainData, setDomainData] = useState<{
    domainInfo: GlobalDomainItem | null;
    pages: GlobalDomainPageItem[];
    changes: GlobalTimelineItem[];
    snapshots: any[];
    stats: any;
  } | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [sitemapModalOpen, setSitemapModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/admin/vault/domains/${encodeURIComponent(domain)}`,
      );
      const json = await res.json();
      if (json.success && json.data) {
        setDomainData(json.data);
      } else {
        toast.error("Domain dossier not found", { description: json.error });
      }
    } catch {
      toast.error("Failed to load domain dossier");
    } finally {
      setIsLoading(false);
    }
  }, [domain]);

  useEffect(() => {
    let ignore = false;

    fetch(`/api/admin/vault/domains/${encodeURIComponent(domain)}`)
      .then((res) => res.json())
      .then((json) => {
        if (!ignore) {
          if (json.success && json.data) {
            setDomainData(json.data);
          } else {
            toast.error("Domain dossier not found", {
              description: json.error,
            });
          }
        }
      })
      .catch(() => {
        if (!ignore) {
          toast.error("Failed to load domain dossier");
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [domain]);

  const handleSyncDomain = async () => {
    setIsSyncing(true);
    toast.info(`Executing live multi-page sync for ${domain}...`);
    try {
      const res = await fetch(
        `/api/admin/vault/domains/${encodeURIComponent(domain)}/sync`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ maxPages: 8 }),
        },
      );
      const json = await res.json();
      if (json.success) {
        toast.success(`Sync finished for ${domain}!`, {
          description: json.message,
        });
        loadData();
      } else {
        toast.error("Sync failed", { description: json.error });
      }
    } catch {
      toast.error("Network error executing sync");
    } finally {
      setIsSyncing(false);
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
      }
    } catch {
      toast.error("Failed to update status");
    }
  };

  const info = domainData?.domainInfo;

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-xs text-muted-foreground font-mono">
          Loading Radar Vault Dossier for {domain}...
        </p>
      </div>
    );
  }

  if (!info) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/admin/vault">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Back to Vault Registry
          </Link>
        </Button>
        <Card className="p-8 text-center space-y-2">
          <h3 className="text-base font-semibold">Domain Not Found</h3>
          <p className="text-xs text-muted-foreground">
            The domain &quot;{domain}&quot; is not currently registered in the
            Global Radar Vault.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back navigation & Action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Button variant="ghost" size="sm" className="h-8 -ml-2 text-xs" asChild>
          <Link href="/admin/vault">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Back to Vault Registry
          </Link>
        </Button>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="default"
            onClick={handleSyncDomain}
            disabled={isSyncing}
            className="h-8 gap-1.5 text-xs font-medium"
          >
            {isSyncing ? (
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
          >
            <FileCode className="h-3.5 w-3.5 text-primary" />
            <span>site.xml / Sitemaps</span>
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={handleToggleStatus}
            className="h-8 text-xs text-muted-foreground"
          >
            {info.status === "active" ? (
              <>
                <Pause className="h-3.5 w-3.5 mr-1" /> Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-emerald-500 mr-1" /> Resume
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Main Header Banner */}
      <div className="rounded-xl border bg-card/60 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-muted border flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
              {info.logoUrl ? (
                <Image
                  src={info.logoUrl}
                  alt={info.name}
                  width={36}
                  height={36}
                  unoptimized
                  className="h-9 w-9 object-contain"
                />
              ) : (
                <Globe className="h-8 w-8 text-muted-foreground" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold tracking-tight">
                  {info.name}
                </h2>
                <Badge
                  variant={info.status === "active" ? "default" : "secondary"}
                  className="text-xs capitalize"
                >
                  {info.status === "active" ? "● Active Monitoring" : "Paused"}
                </Badge>
                <Badge variant="outline" className="text-xs">
                  {info.industry}
                </Badge>
              </div>
              <div className="text-xs text-muted-foreground font-mono mt-1 flex items-center gap-2">
                <span>{domain}</span>
                <a
                  href={`https://${domain}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-primary transition-colors inline-flex items-center gap-1"
                >
                  <ExternalLink className="h-3 w-3" />
                </a>
                <span>•</span>
                <span>
                  Tracked since{" "}
                  {format(new Date(info.trackingSince), "MMM yyyy")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Telemetry Stats */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
        <StatCard
          title="Monitored Routes"
          value={domainData?.pages.length || 0}
          icon={<FileCode className="h-4 w-4 text-primary" />}
        />
        <StatCard
          title="Vault Changes Recorded"
          value={domainData?.changes.length || info.totalChangesCount || 0}
          icon={<Sparkles className="h-4 w-4 text-amber-500" />}
        />
        <StatCard
          title="Last Scanned"
          value={
            info.lastScannedAt
              ? formatDistanceToNow(new Date(info.lastScannedAt), {
                  addSuffix: true,
                })
              : "Pending"
          }
          icon={<Activity className="h-4 w-4 text-emerald-500" />}
        />
        <StatCard
          title="Cadence"
          value={info.monitoringFrequency?.toUpperCase() || "DAILY"}
          icon={<Zap className="h-4 w-4 text-muted-foreground" />}
        />
      </div>

      {/* Workspace Tabs */}
      <Tabs defaultValue="sitemaps" className="space-y-4">
        <TabsList className="h-10 bg-muted/60 p-1">
          <TabsTrigger value="sitemaps" className="text-xs gap-1.5 px-3">
            <FileCode className="h-3.5 w-3.5" />
            <span>
              site.xml &amp; Tracked Pages ({domainData?.pages.length || 0})
            </span>
          </TabsTrigger>
          <TabsTrigger value="telemetry" className="text-xs gap-1.5 px-3">
            <Activity className="h-3.5 w-3.5" />
            <span>Crawl Runs ({domainData?.snapshots.length || 0})</span>
          </TabsTrigger>
          <TabsTrigger value="changes" className="text-xs gap-1.5 px-3">
            <History className="h-3.5 w-3.5" />
            <span>Detected Diffs ({domainData?.changes.length || 0})</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Pages & Sitemaps */}
        <TabsContent value="sitemaps" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileCode className="h-4 w-4 text-primary" />
                    Sitemap Feeds &amp; Monitored Routes
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Every subpage discovered via robots.txt, site.xml, or
                    navigation links for {domain}.
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSitemapModalOpen(true)}
                  className="h-8 gap-1.5 text-xs self-start sm:self-auto"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-primary" />
                  Re-scan site.xml
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <DiscoveredRoutesList
                domain={domain}
                pages={domainData?.pages || []}
                onRefresh={loadData}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Telemetry Logs */}
        <TabsContent value="telemetry" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                Raw Execution Telemetry &amp; Historical Checkpoints
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect SHA-256 hashes, DOM capture timestamps, and screenshot
                captures.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CrawlTelemetryFeed
                domain={domain}
                snapshots={domainData?.snapshots || []}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Detected Diffs */}
        <TabsContent value="changes" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Unmasked Competitive Change Dossier
              </CardTitle>
              <CardDescription className="text-xs">
                Superadmin view of all detected changes recorded into the Radar
                Vault.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {domainData?.changes.length === 0 ? (
                <div className="rounded-md border border-dashed py-12 text-center text-xs text-muted-foreground">
                  No changes detected yet for {domain}. Scans compare live DOM
                  against prior baseline checkpoints.
                </div>
              ) : (
                domainData?.changes.map((change) => (
                  <div
                    key={change.id}
                    className="rounded-lg border bg-card/60 p-4 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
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
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 font-mono text-[11px]">
                        {change.beforeSnippet && (
                          <div className="rounded border border-rose-500/20 bg-rose-500/5 p-3 text-rose-600 dark:text-rose-400">
                            <span className="text-[9px] uppercase tracking-wider block font-sans font-semibold mb-1 opacity-70">
                              Before
                            </span>
                            {change.beforeSnippet}
                          </div>
                        )}
                        {change.afterSnippet && (
                          <div className="rounded border border-emerald-500/20 bg-emerald-500/5 p-3 text-emerald-600 dark:text-emerald-400">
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
                        Recorded{" "}
                        {format(
                          new Date(change.detectedAt),
                          "MMM d, yyyy h:mm:ss a",
                        )}
                      </span>
                      <span className="font-mono">{change.pageType}</span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <SitemapDiscoveryModal
        domain={domain}
        open={sitemapModalOpen}
        onOpenChange={setSitemapModalOpen}
        onSuccess={loadData}
      />
    </div>
  );
}
