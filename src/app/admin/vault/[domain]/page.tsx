"use client";

import { useState, useEffect, useCallback, use } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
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
  Crown,
  Trash2,
  Settings,
  ShieldCheck,
  Clock,
  ChevronRight,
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
import { VisualDiffViewer } from "@/components/dashboard/VisualDiffViewer";
import {
  GlobalDomainItem,
  GlobalDomainPageItem,
  GlobalTimelineItem,
} from "@/lib/services/vault";
import { formatDistanceToNow, format } from "date-fns";
import { toast } from "sonner";

const VALID_TABS = ["sitemaps", "telemetry", "changes", "settings"] as const;
type TabValue = (typeof VALID_TABS)[number];

function isValidTab(tab: string | null): tab is TabValue {
  return VALID_TABS.includes(tab as TabValue);
}

export default function AdminDomainDossierPage({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const { domain: rawDomain } = use(params);
  const domain = decodeURIComponent(rawDomain).toLowerCase().trim();
  const router = useRouter();
  const searchParams = useSearchParams();

  // URL-driven tab state
  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<TabValue>(
    isValidTab(tabParam) ? tabParam : "sitemaps",
  );

  const handleTabChange = (tab: string) => {
    if (!isValidTab(tab)) return;
    setActiveTab(tab);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    router.replace(url.pathname + url.search, { scroll: false });
  };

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
  const [isDeleting, setIsDeleting] = useState(false);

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

  const handleDeleteDomain = async () => {
    if (
      !confirm(
        `Are you sure you want to permanently remove ${domain} from the Global Radar Vault? This cannot be undone.`,
      )
    ) {
      return;
    }
    setIsDeleting(true);
    try {
      const res = await fetch(
        `/api/admin/vault/domains?domain=${encodeURIComponent(domain)}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        toast.success(`Removed ${domain} from Global Vault`);
        router.push("/admin/vault");
      } else {
        toast.error("Failed to delete domain");
      }
    } catch {
      toast.error("Network error deleting domain");
    } finally {
      setIsDeleting(false);
    }
  };

  const info = domainData?.domainInfo;

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-3">
        <div className="relative">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <Crown className="h-4 w-4 text-amber-500 absolute -top-1 -right-1 fill-current" />
        </div>
        <p className="text-xs text-muted-foreground font-mono">
          Loading Radar Vault Dossier for{" "}
          <span className="text-foreground font-semibold">{domain}</span>...
        </p>
      </div>
    );
  }

  if (!info) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link href="/admin/vault" className="hover:text-foreground transition-colors">
            Vault Registry
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground font-medium font-mono">{domain}</span>
        </div>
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
      {/* Breadcrumb & Admin Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link
            href="/admin/vault"
            className="hover:text-foreground transition-colors"
          >
            Vault Registry
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground font-medium font-mono">{domain}</span>
        </div>

        {/* Admin Actions */}
        <div className="flex items-center gap-2 flex-wrap">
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
            <span>site.xml</span>
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={handleToggleStatus}
            className="h-8 text-xs text-muted-foreground hover:text-foreground"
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

          <Button
            size="sm"
            variant="ghost"
            onClick={handleDeleteDomain}
            disabled={isDeleting}
            className="h-8 text-xs text-muted-foreground hover:text-destructive"
            title="Remove domain from Global Vault"
          >
            {isDeleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
            ) : (
              <Trash2 className="h-3.5 w-3.5 mr-1" />
            )}
            <span className="hidden sm:inline">Delete</span>
          </Button>
        </div>
      </div>

      {/* Hero Banner */}
      <div className="rounded-xl border bg-card/60 overflow-hidden shadow-sm">
        {/* Admin Crown Strip */}
        <div className="px-5 py-2 bg-amber-500/10 border-b border-amber-500/20 flex items-center gap-2">
          <Crown className="h-3.5 w-3.5 text-amber-500 fill-current" />
          <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider font-mono">
            Admin Master Control — Radar Vault Dossier
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              Superadmin View
            </span>
          </div>
        </div>

        {/* Domain Identity */}
        <div className="p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-2xl bg-muted border-2 border-border flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                {info.logoUrl ? (
                  <Image
                    src={info.logoUrl}
                    alt={info.name}
                    width={40}
                    height={40}
                    unoptimized
                    className="h-10 w-10 object-contain"
                  />
                ) : (
                  <Globe className="h-9 w-9 text-muted-foreground" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-2xl font-bold tracking-tight">
                    {info.name}
                  </h1>
                  <Badge
                    variant={info.status === "active" ? "default" : "secondary"}
                    className="text-xs capitalize"
                  >
                    {info.status === "active" ? (
                      <span className="flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" />
                        Active Monitoring
                      </span>
                    ) : (
                      "Paused"
                    )}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    {info.industry}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground font-mono mt-1.5 flex items-center gap-2.5 flex-wrap">
                  <a
                    href={`https://${domain}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-primary transition-colors flex items-center gap-1"
                  >
                    {domain}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <span className="text-border">•</span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Tracked since{" "}
                    {format(new Date(info.trackingSince), "MMM d, yyyy")}
                  </span>
                  <span className="text-border">•</span>
                  <span className="flex items-center gap-1">
                    <Zap className="h-3 w-3 text-primary" />
                    {info.monitoringFrequency?.toUpperCase() || "DAILY"} cadence
                  </span>
                </div>
              </div>
            </div>

            {/* Last Scan Status */}
            <div className="shrink-0 rounded-lg border bg-muted/40 px-4 py-3 text-center min-w-[120px]">
              <div className="text-[10px] text-muted-foreground uppercase font-mono mb-1">
                Last Scanned
              </div>
              <div className="text-sm font-bold">
                {info.lastScannedAt
                  ? formatDistanceToNow(new Date(info.lastScannedAt), {
                      addSuffix: true,
                    })
                  : "Pending"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Telemetry KPI Stats */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
        <StatCard
          title="Monitored Routes"
          value={domainData?.pages.length || 0}
          description="Pages tracked via sitemap"
          icon={<FileCode className="h-4 w-4 text-primary" />}
        />
        <StatCard
          title="Vault Changes"
          value={domainData?.changes.length || info.totalChangesCount || 0}
          description="Competitive moves recorded"
          icon={<Sparkles className="h-4 w-4 text-amber-500" />}
        />
        <StatCard
          title="Crawl Runs"
          value={domainData?.snapshots.length || 0}
          description="Execution checkpoints stored"
          icon={<Activity className="h-4 w-4 text-emerald-500" />}
        />
        <StatCard
          title="Cadence"
          value={info.monitoringFrequency?.toUpperCase() || "DAILY"}
          description="Background monitoring interval"
          icon={<Zap className="h-4 w-4 text-indigo-500" />}
        />
      </div>

      {/* Tabbed Workspace */}
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="space-y-4"
      >
        <TabsList className="h-10 bg-muted/60 p-1 w-full sm:w-auto flex">
          <TabsTrigger
            value="sitemaps"
            className="text-xs gap-1.5 px-3 flex-1 sm:flex-none"
          >
            <FileCode className="h-3.5 w-3.5" />
            <span>
              Pages &amp; Sitemaps ({domainData?.pages.length || 0})
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="telemetry"
            className="text-xs gap-1.5 px-3 flex-1 sm:flex-none"
          >
            <Activity className="h-3.5 w-3.5" />
            <span>Crawl Runs ({domainData?.snapshots.length || 0})</span>
          </TabsTrigger>
          <TabsTrigger
            value="changes"
            className="text-xs gap-1.5 px-3 flex-1 sm:flex-none"
          >
            <History className="h-3.5 w-3.5" />
            <span>Detected Diffs ({domainData?.changes.length || 0})</span>
          </TabsTrigger>
          <TabsTrigger
            value="settings"
            className="text-xs gap-1.5 px-3 flex-1 sm:flex-none"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Settings</span>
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

        {/* Tab 2: Crawl Telemetry */}
        <TabsContent value="telemetry" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                Raw Execution Telemetry &amp; Historical Checkpoints
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect SHA-256 hashes, DOM capture timestamps, and screenshot
                captures for each crawler run.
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
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Unmasked Competitive Change Dossier
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Superadmin view of all detected changes recorded into the Radar
                Vault for{" "}
                <span className="font-medium text-foreground">{info.name}</span>.
              </p>
            </div>
            <Badge variant="outline" className="text-xs shrink-0">
              {domainData?.changes.length || 0} diffs
            </Badge>
          </div>

          {domainData?.changes.length === 0 ? (
            <Card className="p-12 text-center border-dashed bg-muted/10 space-y-3">
              <div className="h-12 w-12 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center">
                <Sparkles className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-base">No Changes Detected Yet</h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  Scans compare live DOM against prior baseline checkpoints.
                  When the crawler detects a content update, pricing change, or
                  redesign, the before/after diff and AI analysis will appear here.
                </p>
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {domainData?.changes.map((change) => (
                <Card
                  key={change.id}
                  className="border bg-card/60 overflow-hidden"
                >
                  <CardContent className="p-4 space-y-3">
                    {/* Change Header */}
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant="outline"
                          className="text-[10px] uppercase font-mono tracking-wider bg-muted"
                        >
                          {change.changeType}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className="text-[10px] capitalize"
                        >
                          {change.pageType} page
                        </Badge>
                        <h3 className="font-semibold text-sm text-foreground">
                          {change.title}
                        </h3>
                      </div>
                      <Badge
                        variant="outline"
                        className={`text-[10px] uppercase shrink-0 ${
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

                    {/* AI Explanation */}
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      {change.aiExplanation}
                    </p>

                    {/* Visual Diff Viewer (when screenshots available) */}
                    {(change.beforeScreenshotUrl || change.afterScreenshotUrl) && (
                      <div className="pt-2 border-t">
                        <VisualDiffViewer
                          beforeUrl={change.beforeScreenshotUrl || undefined}
                          afterUrl={change.afterScreenshotUrl || undefined}
                          competitorName={info.name}
                          changeTitle={change.title}
                          pagePath={
                            change.pageType === "homepage"
                              ? "/"
                              : `/${change.pageType}`
                          }
                          detectedAt={change.detectedAt}
                        />
                      </div>
                    )}

                    {/* Text Diff (when no screenshots) */}
                    {!change.beforeScreenshotUrl &&
                      !change.afterScreenshotUrl &&
                      (change.beforeSnippet || change.afterSnippet) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t font-mono text-[11px]">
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

                    {/* Footer metadata */}
                    <div className="text-[10px] text-muted-foreground pt-1 border-t flex items-center justify-between">
                      <span>
                        Recorded{" "}
                        {format(
                          new Date(change.detectedAt),
                          "MMM d, yyyy 'at' h:mm:ss a",
                        )}
                      </span>
                      <span className="font-mono">{change.pageType}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Tab 4: Settings */}
        <TabsContent value="settings" className="space-y-4">
          {/* Tracking Status */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                Tracking Status
              </CardTitle>
              <CardDescription className="text-xs">
                Pause or resume background automated monitoring for this site.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-4 py-3">
                <div>
                  <div className="text-sm font-medium">
                    Current Status:{" "}
                    <span
                      className={
                        info.status === "active"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground"
                      }
                    >
                      {info.status === "active" ? "● Active" : "Paused"}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Continuous background crawlers run on a{" "}
                    <span className="font-medium capitalize">
                      {info.monitoringFrequency || "daily"}
                    </span>{" "}
                    cadence.
                  </div>
                </div>
                <Button
                  variant={info.status === "active" ? "outline" : "default"}
                  size="sm"
                  onClick={handleToggleStatus}
                  className="gap-1.5 shrink-0"
                >
                  {info.status === "active" ? (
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
            </CardContent>
          </Card>

          {/* Domain Metadata */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="h-4 w-4 text-primary" />
                Domain Configuration
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <dt className="text-muted-foreground uppercase font-mono text-[10px] mb-1">
                    Domain
                  </dt>
                  <dd className="font-medium font-mono">{domain}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground uppercase font-mono text-[10px] mb-1">
                    Industry
                  </dt>
                  <dd className="font-medium">{info.industry}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground uppercase font-mono text-[10px] mb-1">
                    Monitoring Cadence
                  </dt>
                  <dd className="font-medium capitalize">
                    {info.monitoringFrequency || "daily"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground uppercase font-mono text-[10px] mb-1">
                    Tracking Since
                  </dt>
                  <dd className="font-medium">
                    {format(new Date(info.trackingSince), "MMM d, yyyy")}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground uppercase font-mono text-[10px] mb-1">
                    Last Scanned
                  </dt>
                  <dd className="font-medium">
                    {info.lastScannedAt
                      ? format(
                          new Date(info.lastScannedAt),
                          "MMM d, yyyy h:mm a",
                        )
                      : "Pending"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground uppercase font-mono text-[10px] mb-1">
                    Pages in Vault
                  </dt>
                  <dd className="font-medium">{domainData?.pages.length || 0}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          {/* Danger Zone */}
          <Card className="border-destructive/30 bg-destructive/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base text-destructive flex items-center gap-2">
                <Trash2 className="h-4 w-4" />
                Danger Zone
              </CardTitle>
              <CardDescription className="text-xs">
                Irreversible actions. Proceed with extreme caution.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between rounded-lg border border-destructive/30 bg-background px-4 py-3 gap-4">
                <div>
                  <div className="text-sm font-medium">
                    Remove from Global Vault
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Permanently delete{" "}
                    <span className="font-mono font-medium">{domain}</span>{" "}
                    from the Radar Vault. All tracked pages, snapshots, and
                    detected diffs will be removed.
                  </div>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDeleteDomain}
                  disabled={isDeleting}
                  className="gap-1.5 shrink-0"
                >
                  {isDeleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  Delete Domain
                </Button>
              </div>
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
