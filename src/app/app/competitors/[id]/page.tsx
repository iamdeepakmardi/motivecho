"use client";

import { useState, useEffect, use, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  ArrowLeft,
  ExternalLink,
  Zap,
  Play,
  Pause,
  RefreshCw,
  Loader2,
  Globe,
  Plus,
  Compass,
  Check,
  AlertCircle,
  Trash2,
  Lock,
  Crown,
  MoreHorizontal,
  ArrowRight,
  ShieldCheck,
  FileText,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { useAppStore } from "@/lib/mock-data/store";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PaywallModal } from "@/components/vault/PaywallModal";
import { validateCompetitorUrl } from "@/lib/utils/url-validator";
import { DiscoveredRoute } from "@/lib/services/crawler/sitemap";
import { Competitor, CompetitorPage } from "@/lib/mock-data/types";

export default function CompetitorDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const {
    competitors,
    competitorPages,
    changes,
    toggleMonitoringStatus,
    deleteCompetitor,
    addChange,
    addCompetitorPage,
    removeCompetitorPage,
    togglePageMonitoring,
    updatePageScreenshot,
    setCompetitorPages,
  } = useAppStore();

  const [isScanning, setIsScanning] = useState(false);
  const [addPageOpen, setAddPageOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [inputUrl, setInputUrl] = useState("");
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveredRoutes, setDiscoveredRoutes] = useState<DiscoveredRoute[]>(
    [],
  );
  const [selectedRoutes, setSelectedRoutes] = useState<Set<string>>(new Set());
  const [isAddingBatch, setIsAddingBatch] = useState(false);

  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [vaultLockedCount, setVaultLockedCount] = useState<number>(0);
  const [isVaultUnlocked, setIsVaultUnlocked] = useState<boolean>(false);
  const [vaultTimelineChanges, setVaultTimelineChanges] = useState<any[]>([]);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeletingCompetitor, setIsDeletingCompetitor] = useState(false);
  const [isTogglingMonitoring, setIsTogglingMonitoring] = useState(false);
  const [removingPageId, setRemovingPageId] = useState<string | null>(null);

  const [directComp, setDirectComp] = useState<Competitor | null>(null);
  const [loadingDirect, setLoadingDirect] = useState(true);

  const storedComp = competitors.find((c) => c.id === id);
  const comp = storedComp || directComp;
  const currentPages: CompetitorPage[] =
    (comp ? competitorPages[comp.id] : []) || [];

  useEffect(() => {
    let active = true;
    if (storedComp) return;

    if (id) {
      fetch(`/api/competitors/${id}`)
        .then((r) => r.json())
        .then((data) => {
          if (!active) return;
          if (data.success && data.data) {
            setDirectComp(data.data);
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
  }, [id, storedComp]);

  useEffect(() => {
    if (id) {
      fetch(`/api/competitors/${id}/pages`)
        .then((r) => r.json())
        .then((data) => {
          if (
            data.success &&
            Array.isArray(data.data) &&
            data.data.length > 0
          ) {
            setCompetitorPages(id, data.data);
          }
        })
        .catch(() => {});
    }
  }, [id, setCompetitorPages]);

  useEffect(() => {
    if (comp?.domain && comp?.id) {
      fetch(
        `/api/vault/timeline?domain=${encodeURIComponent(comp.domain)}&competitorId=${encodeURIComponent(comp.id)}`,
      )
        .then((r) => r.json())
        .then((data) => {
          if (data.success && data.data) {
            setVaultLockedCount(
              typeof data.data.lockedChangesCount === "number"
                ? data.data.lockedChangesCount
                : 0,
            );
            setIsVaultUnlocked(Boolean(data.data.isUnlocked));
            if (Array.isArray(data.data.changes)) {
              setVaultTimelineChanges(data.data.changes);
            }
          }
        })
        .catch(() => {});
    }
  }, [comp?.domain, comp?.id]);

  // Ensure root homepage is initialized if empty
  useEffect(() => {
    if (comp && currentPages.length === 0 && !loadingDirect) {
      const initialRootPage: CompetitorPage = {
        id: `page-${comp.id}-root`,
        competitorId: comp.id,
        url: `https://${comp.domain}`,
        path: "/",
        pageType: "homepage",
        status: "active",
        discoveredVia: "manual",
        lastScreenshotUrl: "",
        lastCrawledAt: new Date().toISOString(),
      };
      addCompetitorPage(comp.id, initialRootPage);
    }
  }, [comp, currentPages.length, loadingDirect, addCompetitorPage]);

  const compChanges = useMemo(() => {
    const directChanges = changes.filter((c) => c.competitorId === id);
    if (directChanges.length > 0) return directChanges;
    return vaultTimelineChanges.map((vc) => ({
      id: vc.id,
      competitorId: id,
      type: vc.changeType || "messaging",
      impact: vc.impact || "medium",
      title: vc.title,
      aiExplanation: vc.aiExplanation,
      detectedAt: vc.detectedAt,
      isLocked: Boolean(vc.isLocked),
    }));
  }, [changes, id, vaultTimelineChanges]);

  // Live URL validation for manual route addition
  const validation = comp
    ? validateCompetitorUrl(inputUrl, comp.domain)
    : {
        isValid: false,
        normalizedUrl: "",
        normalizedPath: "",
        pageType: "other" as const,
      };

  const handleScanNow = async () => {
    if (!comp) return;
    setIsScanning(true);
    toast("Live crawl initiated", {
      description: `Scanning ${comp.domain} routes for changes...`,
    });
    try {
      const activeList = currentPages.filter((p) => p.status === "active");
      const targetPage = activeList[0] || {
        path: "/",
        url: `https://${comp.domain}`,
        id: `page-${comp.id}-root`,
      };

      const res = await fetch(`/api/competitors/${comp.id}/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          competitorId: comp.id,
          competitorName: comp.name,
          domain: comp.domain,
          url: targetPage.url,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(
          data.code === "PRO_TIER_REQUIRED"
            ? "Radar Pro Feature"
            : "Scan Failed",
          {
            description: data.error || "Could not complete live scan.",
          },
        );
        return;
      }
      if (data.data) {
        if (data.data.screenshotUrl) {
          updatePageScreenshot(
            comp.id,
            targetPage.id,
            data.data.screenshotUrl,
            data.data.sha256Hash,
          );
        }
        if (data.data.hasChange && data.data.change) {
          addChange(data.data.change);
          toast.success("Change Detected!", {
            description: `Detected update: ${data.data.change.title}`,
          });
        } else {
          toast.info("Scan Complete", {
            description: "No content changes detected since baseline snapshot.",
          });
        }
      }
    } catch {
      toast.error("Scan Failed", {
        description: "Could not complete live scan.",
      });
    } finally {
      setIsScanning(false);
    }
  };

  const handleToggleMonitoring = async () => {
    if (!comp) return;
    setIsTogglingMonitoring(true);
    try {
      const res = await fetch(`/api/competitors/${comp.id}`, {
        method: "PATCH",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || "Failed to update monitoring status");
        return;
      }
      toggleMonitoringStatus(comp.id);
      const nextStatus = comp.status === "active" ? "paused" : "active";
      toast.success(
        nextStatus === "active"
          ? `Monitoring resumed for ${comp.name}`
          : `Monitoring paused for ${comp.name}`,
      );
    } catch {
      toast.error("Network error while updating monitoring status.");
    } finally {
      setIsTogglingMonitoring(false);
    }
  };

  const handleRemovePage = async (pageId: string, pagePath: string) => {
    if (!comp) return;
    setRemovingPageId(pageId);
    try {
      const res = await fetch(
        `/api/competitors/${comp.id}/pages?pageId=${encodeURIComponent(pageId)}`,
        { method: "DELETE" },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || "Failed to remove route");
        return;
      }
      removeCompetitorPage(comp.id, pageId);
      toast.success("Route removed", {
        description: `${pagePath} has been removed from monitoring.`,
      });
    } catch {
      toast.error("Network error while removing route.");
    } finally {
      setRemovingPageId(null);
    }
  };

  const handleDeleteCompetitor = async () => {
    if (!comp) return;
    setIsDeletingCompetitor(true);
    try {
      const res = await fetch(`/api/competitors/${comp.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || "Failed to delete competitor");
        return;
      }
      deleteCompetitor(comp.id);
      toast.success("Competitor deleted", {
        description: `${comp.name} has been removed from monitoring.`,
      });
      router.push("/app/competitors");
    } catch {
      toast.error("Network error while deleting competitor.");
    } finally {
      setIsDeletingCompetitor(false);
      setIsDeleteModalOpen(false);
    }
  };

  const handleAddPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comp || !validation.isValid) return;

    const pageId = `page-${comp.id}-${Date.now()}`;
    const newPage: CompetitorPage = {
      id: pageId,
      competitorId: comp.id,
      url: validation.normalizedUrl,
      path: validation.normalizedPath,
      pageType: validation.pageType,
      status: "active",
      discoveredVia: "manual",
      lastCrawledAt: new Date().toISOString(),
    };

    addCompetitorPage(comp.id, newPage);
    toast.success("Route added", {
      description: `Now monitoring ${validation.normalizedPath}.`,
    });

    try {
      fetch(`/api/competitors/${comp.id}/pages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputUrl: validation.normalizedUrl,
          competitorDomain: comp.domain,
          competitorName: comp.name,
          discoveredVia: "manual",
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.success && data.data?.page?.lastScreenshotUrl) {
            updatePageScreenshot(
              comp.id,
              pageId,
              data.data.page.lastScreenshotUrl,
            );
          }
        });
    } catch {}

    setInputUrl("");
    setAddPageOpen(false);
  };

  const handleDiscoverSitemap = async () => {
    if (!comp) return;
    setIsDiscovering(true);
    setDiscoverOpen(true);
    try {
      const res = await fetch(`/api/competitors/${comp.id}/discover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: comp.domain }),
      });
      const data = await res.json();
      if (data.success && data.data?.routes) {
        const routes: DiscoveredRoute[] = data.data.routes;
        setDiscoveredRoutes(routes);
        const existingPaths = new Set(currentPages.map((p) => p.path));
        const initialSelected = new Set<string>();
        routes.forEach((r) => {
          if (!existingPaths.has(r.path)) {
            initialSelected.add(r.path);
          }
        });
        setSelectedRoutes(initialSelected);
      }
    } catch {
      toast.error("Discovery error", {
        description: "Failed to parse sitemap.",
      });
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleAddDiscoveredBatch = async () => {
    if (!comp) return;
    setIsAddingBatch(true);
    const routesToAdd = discoveredRoutes.filter((r) =>
      selectedRoutes.has(r.path),
    );

    if (routesToAdd.length === 0) {
      setIsAddingBatch(false);
      setDiscoverOpen(false);
      return;
    }

    try {
      const res = await fetch(`/api/competitors/${comp.id}/pages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routes: routesToAdd }),
      });
      const data = await res.json();
      if (data.success) {
        for (const r of routesToAdd) {
          const cleanPathSlug =
            r.path === "/" || !r.path
              ? "root"
              : r.path.replace(/^\//, "").replace(/[^a-zA-Z0-9]/g, "_") ||
                "root";
          const pageId = `page-${comp.id}-${cleanPathSlug}`;
          addCompetitorPage(comp.id, {
            id: pageId,
            competitorId: comp.id,
            url: r.url,
            path: r.path,
            pageType: r.pageType,
            status: "active",
            discoveredVia: r.discoveredVia,
            lastScreenshotUrl: undefined,
            lastCrawledAt: new Date().toISOString(),
          });
        }
        toast.success("Routes added", {
          description: `Added ${routesToAdd.length} discovered routes for ${comp.name}.`,
        });
      }
    } catch {
      toast.error("Network error while adding routes.");
    } finally {
      setIsAddingBatch(false);
      setDiscoverOpen(false);
    }
  };

  if (loadingDirect && !comp) {
    return (
      <div className="flex flex-col items-center justify-center py-28 space-y-4">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <p className="text-xs text-muted-foreground">
          Loading competitor profile...
        </p>
      </div>
    );
  }

  if (!comp) {
    return (
      <div className="text-center py-24 space-y-3">
        <h2 className="text-xl font-semibold">Competitor not found</h2>
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/app/competitors")}
        >
          Back to list
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back button & Clean Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 mb-2 text-muted-foreground hover:text-foreground h-8 text-xs"
          asChild
        >
          <Link href="/app/competitors">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Competitors
          </Link>
        </Button>

        <PageHeader
          title={comp.name}
          description={`${comp.domain} • ${comp.industry}`}
          action={
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={handleScanNow}
                disabled={isScanning}
                className="gap-1.5"
              >
                {isScanning ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Scanning...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" />
                    Run Scan
                  </>
                )}
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button variant="outline" size="icon" className="h-9 w-9" />
                  }
                >
                  <MoreHorizontal className="h-4 w-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    onClick={() =>
                      window.open(`https://${comp.domain}`, "_blank")
                    }
                    className="cursor-pointer"
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Visit Live Site
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={handleToggleMonitoring}
                    disabled={isTogglingMonitoring}
                    className="cursor-pointer"
                  >
                    {comp.status === "active" ? (
                      <>
                        <Pause className="mr-2 h-4 w-4" />
                        Pause Monitoring
                      </>
                    ) : (
                      <>
                        <Play className="mr-2 h-4 w-4" />
                        Resume Monitoring
                      </>
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setIsDeleteModalOpen(true)}
                    className="text-destructive focus:text-destructive cursor-pointer"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete Competitor
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          }
        />
      </div>

      {/* Compact Status Indicator & Stats */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400 border-b border-neutral-200/80 dark:border-neutral-800 pb-3">
        <div className="flex items-center gap-1.5 font-medium text-neutral-900 dark:text-neutral-100">
          <span
            className={`h-2 w-2 rounded-full ${
              comp.status === "active"
                ? "bg-emerald-500 animate-pulse"
                : "bg-amber-500"
            }`}
          />
          <span className="capitalize">{comp.status}</span>
        </div>
        <span>•</span>
        <span>
          <strong className="text-neutral-900 dark:text-neutral-100">
            {currentPages.length}
          </strong>{" "}
          monitored {currentPages.length === 1 ? "route" : "routes"}
        </span>
        <span>•</span>
        <span>
          <strong className="text-neutral-900 dark:text-neutral-100">
            {comp.changesCount}
          </strong>{" "}
          detected {comp.changesCount === 1 ? "shift" : "shifts"}
        </span>
        <span>•</span>
        <span className="text-neutral-400 dark:text-neutral-500 font-mono">
          Hourly automated scans
        </span>

        {/* Compact Pro Vault Indicator */}
        {!isVaultUnlocked && vaultLockedCount > 0 ? (
          <div className="ml-auto flex items-center gap-2">
            <Badge
              variant="outline"
              className="bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-900/50 text-[10px] cursor-pointer"
              onClick={() => setIsPaywallOpen(true)}
            >
              <Lock className="h-3 w-3 mr-1" />
              {vaultLockedCount} retroactive changes archived
            </Badge>
          </div>
        ) : isVaultUnlocked ? (
          <div className="ml-auto flex items-center gap-2">
            <Badge
              variant="outline"
              className="bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/50 text-[10px]"
            >
              <Crown className="h-3 w-3 mr-1" />
              Radar Vault Pro Active
            </Badge>
          </div>
        ) : null}
      </div>

      {/* Main Tabbed Interface */}
      <Tabs defaultValue="changes" className="space-y-4">
        <TabsList className="bg-neutral-100 dark:bg-neutral-800/80 p-1 rounded-lg h-9 w-fit">
          <TabsTrigger
            value="changes"
            className="text-xs px-3 rounded-md data-[state=active]:bg-white data-[state=active]:text-neutral-900 data-[state=active]:shadow-xs dark:data-[state=active]:bg-neutral-900 dark:data-[state=active]:text-white font-medium"
          >
            Changes ({compChanges.length})
          </TabsTrigger>
          <TabsTrigger
            value="pages"
            className="text-xs px-3 rounded-md data-[state=active]:bg-white data-[state=active]:text-neutral-900 data-[state=active]:shadow-xs dark:data-[state=active]:bg-neutral-900 dark:data-[state=active]:text-white font-medium"
          >
            Tracked Pages ({currentPages.length})
          </TabsTrigger>
          <TabsTrigger
            value="intelligence"
            className="text-xs px-3 rounded-md data-[state=active]:bg-white data-[state=active]:text-neutral-900 data-[state=active]:shadow-xs dark:data-[state=active]:bg-neutral-900 dark:data-[state=active]:text-white font-medium"
          >
            Intelligence Dossier
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Detected Changes Feed */}
        <TabsContent value="changes" className="space-y-4 outline-none">
          {compChanges.length === 0 ? (
            <div className="rounded-2xl border border-neutral-200/80 dark:border-neutral-800 p-8 text-center bg-white dark:bg-neutral-900/50 space-y-2 shadow-xs">
              <Clock className="h-8 w-8 text-neutral-400 dark:text-neutral-500 mx-auto" />
              <h4 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
                No changes detected yet
              </h4>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-sm mx-auto">
                Continuous crawlers will flag any visual, text, or pricing
                adjustments here as soon as they happen.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={handleScanNow}
                disabled={isScanning}
                className="mt-2 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5 mr-1" /> Check Now
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {compChanges.map((change: any) => (
                <div
                  key={change.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-4.5 rounded-2xl border border-neutral-200/80 bg-white hover:border-neutral-300 hover:shadow-md transition-all gap-4 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border capitalize ${
                          change.impact === "high"
                            ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50"
                            : change.impact === "medium"
                              ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50"
                              : "bg-neutral-100 text-neutral-700 border border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700"
                        }`}
                      >
                        {change.type} • {change.impact}
                      </span>
                      <span className="text-neutral-400 dark:text-neutral-500 text-[11px] font-mono">
                        {format(
                          new Date(change.detectedAt),
                          "MMM d, yyyy 'at' h:mm a",
                        )}
                      </span>
                    </div>

                    <Link
                      href={
                        change.isLocked
                          ? `/app/vault/${encodeURIComponent(comp.domain)}`
                          : `/app/changes/${change.id}`
                      }
                      className="font-semibold text-sm hover:underline block leading-snug"
                    >
                      {change.title}
                    </Link>

                    {change.aiExplanation && (
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {change.aiExplanation}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0">
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1"
                    >
                      <Link
                        href={
                          change.isLocked
                            ? `/app/vault/${encodeURIComponent(comp.domain)}`
                            : `/app/changes/${change.id}`
                        }
                      >
                        Inspect Diff
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Monitored Pages List */}
        <TabsContent value="pages" className="space-y-4 outline-none">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Configure which paths on{" "}
              <span className="font-mono text-foreground">{comp.domain}</span>{" "}
              are monitored.
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1"
                onClick={handleDiscoverSitemap}
              >
                <Compass className="h-3.5 w-3.5 text-primary" />
                Discover Sitemap
              </Button>

              <Dialog open={addPageOpen} onOpenChange={setAddPageOpen}>
                <DialogTrigger
                  render={<Button size="sm" className="h-8 text-xs gap-1" />}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Route
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Route to Monitor</DialogTitle>
                    <DialogDescription>
                      Enter a path (e.g.{" "}
                      <code className="text-primary">/pricing</code>) on{" "}
                      {comp.domain}.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleAddPage} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="route-url">Path or URL</Label>
                      <Input
                        id="route-url"
                        placeholder={`/pricing or https://${comp.domain}/changelog`}
                        value={inputUrl}
                        onChange={(e) => setInputUrl(e.target.value)}
                        required
                        autoFocus
                      />

                      {inputUrl.trim() && (
                        <div
                          className={`text-xs p-2 rounded-md ${
                            validation.isValid
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "bg-destructive/10 text-destructive"
                          }`}
                        >
                          {validation.isValid
                            ? `Valid route: ${validation.normalizedPath} (${validation.pageType})`
                            : validation.errorMessage ||
                              `Domain must match ${comp.domain}`}
                        </div>
                      )}
                    </div>

                    <DialogFooter>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setAddPageOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" disabled={!validation.isValid}>
                        Add &amp; Monitor
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          <div className="border rounded-xl bg-card overflow-hidden divide-y">
            {currentPages.map((page) => (
              <div
                key={page.id}
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 gap-3 hover:bg-muted/30 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-semibold text-foreground">
                      {page.path}
                    </span>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {page.pageType}
                    </Badge>
                    {page.lastCrawlStatus === "failed" ||
                    page.status === "error" ? (
                      <Badge
                        variant="outline"
                        className="text-[10px] flex items-center gap-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                      >
                        <AlertCircle className="h-3 w-3 shrink-0" />
                        <span>
                          {page.lastCrawlError
                            ?.toLowerCase()
                            .includes("challenge") ||
                          page.lastCrawlError
                            ?.toLowerCase()
                            .includes("cloudflare")
                            ? "Bot Protection Detected — Stealth Crawler Queued"
                            : "Crawl Blocked — Retrying"}
                        </span>
                      </Badge>
                    ) : null}
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                    <span className="truncate max-w-xs">{page.url}</span>
                    <span>•</span>
                    <span>
                      {page.lastCrawledAt
                        ? `Last crawled ${format(new Date(page.lastCrawledAt), "MMM d, h:mm a")}`
                        : "Pending crawl"}
                    </span>
                    {page.lastCrawlError && (
                      <>
                        <span>•</span>
                        <span className="text-[11px] text-amber-600 dark:text-amber-400 font-mono">
                          {page.lastCrawlError}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs text-muted-foreground"
                    onClick={() => togglePageMonitoring(comp.id, page.id)}
                  >
                    {page.status === "active" ? (
                      <span className="text-emerald-500 font-medium">
                        Active
                      </span>
                    ) : (
                      <span>Paused</span>
                    )}
                  </Button>
                  {page.path !== "/" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                      onClick={() => handleRemovePage(page.id, page.path)}
                      disabled={removingPageId === page.id}
                      title="Remove route"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* Tab 3: Intelligence Dossier */}
        <TabsContent value="intelligence" className="space-y-4 outline-none">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Strategic Profile</CardTitle>
              <CardDescription>
                Synthesized market positioning and messaging
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Live Hero Headline
                </span>
                <p className="font-medium text-foreground text-sm">
                  {comp.currentHeadline
                    ? `"${comp.currentHeadline}"`
                    : "No headline extracted yet."}
                </p>
              </div>

              <div className="space-y-1 pt-2 border-t">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Positioning Angle
                </span>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {comp.currentPositioning ||
                    "Awaiting AI positioning synthesis."}
                </p>
              </div>

              <div className="space-y-1 pt-2 border-t">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Pricing Summary
                </span>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {comp.currentPricingSummary ||
                    "Pricing model being analyzed by crawler."}
                </p>
              </div>

              {comp.featureCategories && comp.featureCategories.length > 0 && (
                <div className="space-y-1 pt-2 border-t">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                    Feature Categories
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {comp.featureCategories.map((cat: string) => (
                      <Badge key={cat} variant="secondary" className="text-xs">
                        {cat}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Sitemap Discovery Modal */}
      <Dialog open={discoverOpen} onOpenChange={setDiscoverOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-primary" /> Discovered Routes via
              Sitemap
            </DialogTitle>
            <DialogDescription>
              We parsed{" "}
              <code className="text-primary">{comp.domain}/sitemap.xml</code>.
              Pick routes to track.
            </DialogDescription>
          </DialogHeader>

          {isDiscovering ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-xs text-muted-foreground">
                Parsing sitemap tree...
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
              {discoveredRoutes.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-xs">
                  No new sitemap routes found. You can add routes manually.
                </div>
              ) : (
                discoveredRoutes.map((route) => {
                  const isSelected = selectedRoutes.has(route.path);
                  const isAlreadyTracked = currentPages.some(
                    (p) => p.path === route.path,
                  );

                  return (
                    <div
                      key={route.path}
                      onClick={() => {
                        if (isAlreadyTracked) return;
                        const next = new Set(selectedRoutes);
                        if (isSelected) next.delete(route.path);
                        else next.add(route.path);
                        setSelectedRoutes(next);
                      }}
                      className={`flex items-center justify-between p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        isAlreadyTracked
                          ? "opacity-50 cursor-not-allowed bg-muted"
                          : isSelected
                            ? "border-primary bg-primary/5"
                            : "hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/30"
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3" />}
                        </div>
                        <span className="font-mono font-medium truncate">
                          {route.path}
                        </span>
                      </div>
                      <Badge
                        variant="outline"
                        className="text-[10px] capitalize shrink-0 ml-2"
                      >
                        {route.pageType}
                      </Badge>
                    </div>
                  );
                })
              )}
            </div>
          )}

          <DialogFooter className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {selectedRoutes.size} selected
            </span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDiscoverOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleAddDiscoveredBatch}
                disabled={selectedRoutes.size === 0 || isAddingBatch}
              >
                {isAddingBatch ? "Adding..." : "Add Selected Routes"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Competitor Confirmation Dialog */}
      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="h-10 w-10 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mb-2">
              <AlertCircle className="h-5 w-5" />
            </div>
            <DialogTitle>Delete {comp?.name}?</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete{" "}
              <strong>{comp?.name}</strong> ({comp?.domain})? All tracked routes
              and history will be removed.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-4">
            <Button
              variant="outline"
              onClick={() => setIsDeleteModalOpen(false)}
              disabled={isDeletingCompetitor}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteCompetitor}
              disabled={isDeletingCompetitor}
            >
              {isDeletingCompetitor ? "Deleting..." : "Delete Competitor"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <PaywallModal
        open={isPaywallOpen}
        onOpenChange={setIsPaywallOpen}
        domainName={comp.name}
        lockedCount={vaultLockedCount}
      />
    </div>
  );
}
