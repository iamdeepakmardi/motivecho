/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/mock-data/store";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  ExternalLink,
  Activity,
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
  Image as ImageIcon,
  CheckCircle2,
  Camera,
  Maximize2,
  Sparkles,
  ScrollText,
  Expand,
  Minimize2,
  Lock,
  Crown,
} from "lucide-react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { PaywallModal } from "@/components/vault/PaywallModal";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { StatCard } from "@/components/dashboard/StatCard";
import { toast } from "sonner";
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

  // Active screenshot preview & display mode state
  const [selectedPageId, setSelectedPageId] = useState<string>("");
  const [isRetakingScreenshot, setIsRetakingScreenshot] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"scroll" | "expanded">("scroll");
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [vaultChangesCount, setVaultChangesCount] = useState<number | null>(
    null,
  );
  const [vaultLockedCount, setVaultLockedCount] = useState<number>(0);
  const [isVaultUnlocked, setIsVaultUnlocked] = useState<boolean>(false);
  const [vaultTimelineChanges, setVaultTimelineChanges] = useState<any[]>([]);
  const [hasAutoTriggeredCapture, setHasAutoTriggeredCapture] = useState(false);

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
    // The list route populates the shared store. Only fetch directly for a
    // bookmarked/deep-linked competitor that is not already available.
    if (storedComp) {
      return;
    }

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
            setVaultChangesCount(
              typeof data.data.totalTrackedChanges === "number"
                ? data.data.totalTrackedChanges
                : (data.data.changes?.length ?? 0),
            );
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

  // If no pages yet and direct fetch finished, initialize root homepage consistently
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

  // Derive the active selected page during render — no setState needed.
  // Falls back: explicit selection → first page of root page id when pages exist.
  const derivedSelectedPageId =
    selectedPageId ||
    (currentPages.length > 0
      ? currentPages[0].id
      : comp
        ? `page-${comp.id}-root`
        : undefined);

  const activePreviewPage =
    currentPages.find((p) => p.id === derivedSelectedPageId) || currentPages[0];

  const compChanges = changes
    .filter((c) => c.competitorId === id)
    .sort(
      (a, b) =>
        new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
    );

  const latestVaultChangeScreenshot =
    vaultTimelineChanges.find(
      (c) => c.afterScreenshotUrl || c.beforeScreenshotUrl,
    )?.afterScreenshotUrl ||
    vaultTimelineChanges.find((c) => c.beforeScreenshotUrl)
      ?.beforeScreenshotUrl;

  const displayedChanges =
    compChanges.length > 0
      ? compChanges
      : vaultTimelineChanges.map((vc) => ({
          id: vc.id,
          competitorId: id,
          type: vc.changeType || "messaging",
          impact: vc.impact || "medium",
          title: vc.title,
          aiExplanation: vc.aiExplanation,
          detectedAt: vc.detectedAt,
          isLocked: Boolean(vc.isLocked),
          afterScreenshotUrl: vc.afterScreenshotUrl,
          beforeScreenshotUrl: vc.beforeScreenshotUrl,
        }));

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
      if (data.success && data.data) {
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

  const handleRetakeScreenshot = async (page: CompetitorPage) => {
    if (!comp) return;
    setIsRetakingScreenshot(true);
    toast("Capturing full-page screenshot", {
      description: `Taking full-site high-res snapshot of ${page.path}...`,
    });
    try {
      const res = await fetch(`/api/competitors/${comp.id}/screenshot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: page.url,
          pageId: page.id,
          fullPage: true,
        }),
      });
      const data = await res.json();
      if (data.success && data.data?.screenshotUrl) {
        updatePageScreenshot(comp.id, page.id, data.data.screenshotUrl);
        toast.success("Full-Page Screenshot Updated!", {
          description: `Saved full-site snapshot to Supabase Storage.`,
        });
      } else {
        toast.error("Capture failed", {
          description: "Could not fetch screenshot.",
        });
      }
    } catch {
      toast.error("Capture failed", {
        description: "Network error during screenshot.",
      });
    } finally {
      setIsRetakingScreenshot(false);
    }
  };

  const handleAddPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comp || !validation.isValid) return;

    const cleanPathSlug =
      validation.normalizedPath === "/" || !validation.normalizedPath
        ? "root"
        : validation.normalizedPath
            .replace(/^\//, "")
            .replace(/[^a-zA-Z0-9]/g, "_") || "root";
    const pageId = `page-${comp.id}-${cleanPathSlug}`;
    const initialScreenshot = "";

    const newPage: CompetitorPage = {
      id: pageId,
      competitorId: comp.id,
      url: validation.normalizedUrl,
      path: validation.normalizedPath,
      pageType: validation.pageType,
      status: "active",
      discoveredVia: "manual",
      lastScreenshotUrl: initialScreenshot,
      lastCrawledAt: new Date().toISOString(),
    };

    addCompetitorPage(comp.id, newPage);
    setSelectedPageId(newPage.id);
    toast.success("Page added to tracking", {
      description: `Monitoring ${validation.normalizedPath} on Supabase Storage.`,
    });

    // Also trigger background baseline capture via API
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
    } catch {
      // safe fallback
    }

    setInputUrl("");
    setAddPageOpen(false);
  };

  // Auto-sync vault screenshot to competitor page if available
  useEffect(() => {
    if (
      comp?.id &&
      activePreviewPage &&
      !activePreviewPage.lastScreenshotUrl &&
      latestVaultChangeScreenshot
    ) {
      updatePageScreenshot(
        comp.id,
        activePreviewPage.id,
        latestVaultChangeScreenshot,
      );
    }
  }, [
    comp?.id,
    activePreviewPage,
    latestVaultChangeScreenshot,
    updatePageScreenshot,
  ]);

  // Auto-capture screenshot if no screenshot exists yet
  useEffect(() => {
    if (
      comp?.id &&
      activePreviewPage &&
      !activePreviewPage.lastScreenshotUrl &&
      !latestVaultChangeScreenshot &&
      !isRetakingScreenshot &&
      !hasAutoTriggeredCapture &&
      !loadingDirect
    ) {
      setHasAutoTriggeredCapture(true);
      handleRetakeScreenshot(activePreviewPage);
    }
  }, [
    comp?.id,
    activePreviewPage,
    latestVaultChangeScreenshot,
    isRetakingScreenshot,
    hasAutoTriggeredCapture,
    loadingDirect,
  ]);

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
        // Pre-select routes not already tracked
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
        toast.success("Routes added to monitor", {
          description: `Added ${routesToAdd.length} discovered routes for ${comp.name}. Baseline crawls scheduled.`,
        });
      } else {
        toast.error("Failed to add discovered routes", {
          description: data.error || "Please try again.",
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
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">
          Loading competitor details...
        </p>
      </div>
    );
  }

  if (!comp) {
    return (
      <div className="text-center py-24">
        <h2 className="text-2xl font-semibold">Competitor not found</h2>
        <Button variant="link" onClick={() => router.push("/app/competitors")}>
          Back to list
        </Button>
      </div>
    );
  }

  const fallbackLiveScreenshot = "";

  const activeScreenshot =
    activePreviewPage?.lastScreenshotUrl ||
    compChanges[0]?.afterScreenshotUrl ||
    compChanges[0]?.beforeScreenshotUrl ||
    latestVaultChangeScreenshot ||
    fallbackLiveScreenshot;

  return (
    <div className="space-y-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 mb-2 text-muted-foreground"
          asChild
        >
          <Link href="/app/competitors">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Competitors
          </Link>
        </Button>
        <PageHeader
          title={comp.name}
          description={`${comp.domain} • ${comp.industry}`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={handleScanNow} disabled={isScanning}>
                {isScanning ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />{" "}
                    Scanning...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" /> Scan All Pages
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={handleToggleMonitoring}
                disabled={isTogglingMonitoring}
              >
                {isTogglingMonitoring ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : comp.status === "active" ? (
                  <Pause className="mr-2 h-4 w-4" />
                ) : (
                  <Play className="mr-2 h-4 w-4" />
                )}
                {comp.status === "active"
                  ? "Pause Monitoring"
                  : "Resume Monitoring"}
              </Button>
              <Button variant="outline" asChild>
                <a
                  href={`https://${comp.domain}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Visit Site <ExternalLink className="ml-2 h-4 w-4" />
                </a>
              </Button>
              <Button
                variant="outline"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                onClick={() => setIsDeleteModalOpen(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" /> Delete Competitor
              </Button>
            </div>
          }
        />
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard title="Risk Score" value={`${comp.riskScore}/100`} />
        <StatCard
          title="Monitored Pages"
          value={currentPages.length}
          icon={<Globe className="h-4 w-4 text-primary" />}
        />
        <StatCard
          title="Total Changes"
          value={comp.changesCount}
          icon={<Activity className="h-4 w-4" />}
        />
        <StatCard
          title="High Impact"
          value={comp.highImpactChangesCount}
          icon={<Zap className="h-4 w-4 text-amber-500" />}
        />
      </div>

      {/* Locked Historical Radar Vault Banner — ONLY rendered if genuine locked historical changes exist prior to tracking */}
      {!isVaultUnlocked && vaultLockedCount > 0 && (
        <div className="relative overflow-hidden rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-4 md:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm md:text-base text-foreground">
                  🔒 {vaultLockedCount} historical{" "}
                  {vaultLockedCount === 1 ? "change was" : "changes were"}{" "}
                  recorded for {comp.name}
                </span>
                <Badge
                  variant="outline"
                  className="bg-amber-500/10 text-amber-500 border-amber-500/30 text-[10px] font-mono"
                >
                  PRO VAULT
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 max-w-2xl">
                We tracked {comp.name}&apos;s pricing updates, positioning
                shifts, and feature changes before you started monitoring on{" "}
                {format(
                  new Date(
                    comp.createdAt ||
                      comp.lastChangeAt ||
                      "2026-01-01T00:00:00.000Z",
                  ),
                  "MMMM d, yyyy",
                )}
                . Upgrade to Radar Vault Pro to unlock retroactive archives up
                to 1 year.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button size="sm" variant="outline" className="text-xs" asChild>
              <Link href={`/app/vault/${encodeURIComponent(comp.domain)}`}>
                Preview Vault
              </Link>
            </Button>
            <Button
              size="sm"
              className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-medium shadow-md shadow-amber-500/20"
              onClick={() => setIsPaywallOpen(true)}
            >
              <Crown className="mr-1.5 h-3.5 w-3.5 fill-current" />
              Unlock Full History &rarr;
            </Button>
          </div>
        </div>
      )}

      {/* Pro Vault Active Banner — Rendered when organization has full retroactive Vault access */}
      {isVaultUnlocked && (
        <div className="relative overflow-hidden rounded-xl border border-emerald-500/30 bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-transparent p-4 md:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm md:text-base text-foreground">
                  Radar Vault Pro Active — 365-Day Historical Dossier Unlocked
                </span>
                <Badge
                  variant="outline"
                  className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[10px] font-mono"
                >
                  PRO UNLOCKED
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 max-w-2xl">
                Your account has full retroactive access to {comp.name}&apos;s
                historical pricing adjustments, landing page redesigns, visual
                snapshot diffs, and strategic AI implications.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="border-emerald-500/40 hover:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium shrink-0"
            asChild
          >
            <Link href={`/app/vault/${encodeURIComponent(comp.domain)}`}>
              Open Full Vault Dossier &rarr;
            </Link>
          </Button>
        </div>
      )}

      {/* FRONTEND FULL-PAGE SCREENSHOT & SNAPSHOT GALLERY */}
      <Card className="border-primary/20 shadow-sm overflow-hidden">
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b bg-muted/20 pb-4">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Camera className="h-5 w-5 text-primary" /> Full-Page Live
              Snapshots & Visual Gallery
            </CardTitle>
            <CardDescription>
              Complete full-site captures (header to footer) stored in Supabase
              Storage. Scroll vertically to inspect full pages.
            </CardDescription>
          </div>

          {activePreviewPage && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setViewMode(viewMode === "scroll" ? "expanded" : "scroll")
                }
                title={
                  viewMode === "scroll"
                    ? "Expand full height"
                    : "Collapse to scrollable viewport"
                }
              >
                {viewMode === "scroll" ? (
                  <>
                    <Expand className="mr-1.5 h-3.5 w-3.5" /> Full Height
                  </>
                ) : (
                  <>
                    <Minimize2 className="mr-1.5 h-3.5 w-3.5" /> Scroll Box
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleRetakeScreenshot(activePreviewPage)}
                disabled={isRetakingScreenshot}
              >
                {isRetakingScreenshot ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />{" "}
                    Capturing Full Site...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retake Live
                    Screenshot
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsLightboxOpen(true)}
              >
                <Maximize2 className="mr-1.5 h-3.5 w-3.5" /> Fullscreen Lightbox
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <a
                  href={activePreviewPage.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Live Site <ExternalLink className="ml-1 h-3.5 w-3.5" />
                </a>
              </Button>
            </div>
          )}
        </CardHeader>

        <CardContent className="p-4 space-y-4">
          {/* Route selector pills */}
          <div className="flex flex-wrap items-center gap-2 border-b pb-3">
            <span className="text-xs font-semibold text-muted-foreground mr-1">
              Select Route:
            </span>
            {currentPages.map((page) => (
              <Button
                key={page.id}
                variant={selectedPageId === page.id ? "default" : "outline"}
                size="sm"
                className="h-7 text-xs font-mono px-3"
                onClick={() => setSelectedPageId(page.id)}
              >
                <Globe className="mr-1 h-3 w-3" />
                {page.path}
                <Badge
                  variant="secondary"
                  className="ml-1.5 text-[9px] py-0 px-1 capitalize"
                >
                  {page.pageType}
                </Badge>
              </Button>
            ))}
          </div>

          {/* Full-Page Screenshot Display Container */}
          <div className="relative rounded-lg border bg-neutral-950 overflow-hidden shadow-inner group">
            {/* Browser top sticky header */}
            <div className="sticky top-0 z-20 flex items-center justify-between px-3 py-2 border-b border-neutral-800 bg-neutral-900/95 backdrop-blur text-xs text-neutral-400">
              <div className="flex items-center gap-1.5">
                <div className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
                <div className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
                <div className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
                <span className="ml-2 font-mono text-[11px] text-neutral-300">
                  {activePreviewPage
                    ? activePreviewPage.url
                    : `https://${comp.domain}`}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px]">
                <Badge
                  variant="outline"
                  className="text-neutral-400 border-neutral-700"
                >
                  1440px Full Height
                </Badge>
                <span className="text-neutral-500">Supabase Storage</span>
              </div>
            </div>

            {/* Scrollable Full Site Image Canvas */}
            {activeScreenshot ? (
              <div
                className={`relative w-full bg-neutral-950 ${
                  viewMode === "scroll"
                    ? "max-h-[640px] overflow-y-auto scrollbar-thin"
                    : "h-auto"
                }`}
              >
                <img
                  src={activeScreenshot}
                  alt={`${comp.name} ${activePreviewPage?.path || "/"} full site screenshot`}
                  className="w-full h-auto block select-none"
                />
              </div>
            ) : isRetakingScreenshot ? (
              <div className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground bg-neutral-950 min-h-[380px] rounded-lg border border-border">
                <div className="relative flex items-center justify-center mb-5">
                  <div className="absolute h-16 w-16 rounded-full bg-primary/20 animate-ping" />
                  <div className="h-12 w-12 rounded-full bg-primary/10 border border-primary/40 flex items-center justify-center text-primary shadow-lg shadow-primary/20">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                </div>
                <p className="text-base font-semibold text-neutral-100">
                  Capturing Live Full-Page Snapshot...
                </p>
                <p className="text-xs text-neutral-400 max-w-sm mt-1.5 leading-relaxed">
                  Rendering {comp.domain} via Cloudflare Browser Rendering and
                  saving high-res snapshot to Supabase Storage.
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground bg-neutral-950 min-h-[360px] rounded-lg border border-border">
                <Camera className="h-10 w-10 mb-3 opacity-40 text-neutral-400" />
                <p className="text-base font-medium text-neutral-200">
                  No Snapshot Captured Yet
                </p>
                <p className="text-xs text-neutral-400 max-w-sm mt-1 mb-4">
                  Capture a full-page high-resolution snapshot using Cloudflare
                  Browser Rendering.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    activePreviewPage &&
                    handleRetakeScreenshot(activePreviewPage)
                  }
                  disabled={!activePreviewPage}
                >
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                  Capture Snapshot Now
                </Button>
              </div>
            )}

            {/* Bottom info bar */}
            <div className="flex items-center justify-between p-2.5 bg-neutral-900/95 border-t border-neutral-800 text-[11px] text-neutral-400">
              <div className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span>
                  Full-page capture for{" "}
                  <strong>{activePreviewPage?.path}</strong> • Scroll to view
                  pricing, features, and footer
                </span>
              </div>
              <div>
                Last scanned:{" "}
                {activePreviewPage?.lastCrawledAt
                  ? format(
                      new Date(activePreviewPage.lastCrawledAt),
                      "MMM d, yyyy 'at' h:mm a",
                    )
                  : "Recent"}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tracked Routes & Sitemap Explorer */}
      <Card id="pages" className="border-primary/20 shadow-sm">
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary" /> Tracked Routes & Pages
              ({currentPages.length})
            </CardTitle>
            <CardDescription>
              Two-tier monitoring: Fast HTML hash check + automated full-site
              screenshots on change.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {/* Sitemap Discovery Button */}
            <Button variant="outline" size="sm" onClick={handleDiscoverSitemap}>
              <Compass className="mr-1.5 h-4 w-4 text-primary" /> Discover via
              Sitemap
            </Button>

            {/* Manual Add Page Dialog */}
            <Dialog open={addPageOpen} onOpenChange={setAddPageOpen}>
              <DialogTrigger render={<Button size="sm" />}>
                <Plus className="mr-1.5 h-4 w-4" /> Add Page
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Route to Monitor</DialogTitle>
                  <DialogDescription>
                    Enter a relative path (e.g.{" "}
                    <code className="text-primary">/pricing</code>) or full URL
                    matching <code className="text-primary">{comp.domain}</code>
                    .
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleAddPage} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="url">Route Path or URL</Label>
                    <Input
                      id="url"
                      placeholder={`/pricing or https://${comp.domain}/changelog`}
                      value={inputUrl}
                      onChange={(e) => setInputUrl(e.target.value)}
                      required
                    />

                    {/* Real-time Domain Validation Feedback */}
                    {inputUrl.trim() && (
                      <div
                        className={`text-xs flex items-center gap-1.5 p-2 rounded-md ${
                          validation.isValid
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                            : "bg-destructive/10 text-destructive border border-destructive/20"
                        }`}
                      >
                        {validation.isValid ? (
                          <>
                            <Check className="h-4 w-4 shrink-0" />
                            <span>
                              Valid target:{" "}
                              <strong>{validation.normalizedPath}</strong> (
                              {validation.pageType})
                            </span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            <span>
                              {validation.errorMessage ||
                                `Domain must match ${comp.domain}`}
                            </span>
                          </>
                        )}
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
                      Add & Capture Baseline
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="divide-y rounded-md border">
            {currentPages.map((page) => (
              <div
                key={page.id}
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 gap-3 hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSelectedPageId(page.id)}
                    className="h-10 w-10 rounded-lg border bg-muted overflow-hidden shrink-0 hover:ring-2 hover:ring-primary transition-all relative"
                    title="Click to preview full-page screenshot"
                  >
                    {page.lastScreenshotUrl ? (
                      <img
                        src={page.lastScreenshotUrl}
                        alt={page.path}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <ImageIcon className="h-4 w-4 m-auto text-muted-foreground" />
                    )}
                  </button>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold">
                        {page.path}
                      </span>
                      <Badge
                        variant="outline"
                        className="text-[10px] capitalize"
                      >
                        {page.pageType}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px]">
                        {page.discoveredVia}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                      <span>{page.url}</span>
                      <span>•</span>
                      <span>
                        Last checked:{" "}
                        {page.lastCrawledAt
                          ? format(
                              new Date(page.lastCrawledAt),
                              "MMM d, h:mm a",
                            )
                          : "Pending"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => {
                      setSelectedPageId(page.id);
                      toast.info(
                        `Previewing full-site screenshot for ${page.path}`,
                      );
                    }}
                  >
                    <Camera className="h-3 w-3 mr-1" /> View Full Snapshot
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => togglePageMonitoring(comp.id, page.id)}
                  >
                    {page.status === "active" ? (
                      <span className="text-emerald-500 font-medium">
                        Active
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Paused</span>
                    )}
                  </Button>
                  {page.path !== "/" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                      onClick={() => handleRemovePage(page.id, page.path)}
                      disabled={removingPageId === page.id}
                      title="Remove route from monitoring"
                    >
                      {removingPageId === page.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Fullscreen Lightbox Modal with Full-Site Vertical Scroll */}
      <Dialog open={isLightboxOpen} onOpenChange={setIsLightboxOpen}>
        <DialogContent className="max-w-6xl w-[95vw] h-[90vh] p-0 overflow-hidden flex flex-col bg-neutral-950 border-neutral-800">
          <div className="flex items-center justify-between p-3 border-b border-neutral-800 bg-neutral-900 text-sm text-neutral-200">
            <div className="flex items-center gap-2 font-mono text-xs">
              <Camera className="h-4 w-4 text-primary" />
              <span>
                Full-Site Capture:{" "}
                {activePreviewPage
                  ? activePreviewPage.url
                  : `https://${comp.domain}`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className="text-neutral-400 border-neutral-700"
              >
                1440px Width • Full Height
              </Badge>
              {activeScreenshot ? (
                <Button size="sm" variant="ghost" asChild>
                  <a
                    href={activeScreenshot}
                    target="_blank"
                    rel="noreferrer"
                    download
                  >
                    Download Original Asset
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
          <div className="flex-1 w-full bg-neutral-950 overflow-y-auto p-4 flex justify-center">
            {activeScreenshot ? (
              <div className="w-full max-w-5xl">
                <img
                  src={activeScreenshot}
                  alt="Fullscreen snapshot"
                  className="w-full h-auto rounded border border-neutral-800 block shadow-2xl"
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-16 text-center text-neutral-400">
                <Camera className="h-10 w-10 mb-2 opacity-40" />
                <p className="text-sm">No snapshot image available</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Sitemap Discovery Modal */}
      <Dialog open={discoverOpen} onOpenChange={setDiscoverOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-primary" /> Discovered Routes via
              Sitemap
            </DialogTitle>
            <DialogDescription>
              We parsed{" "}
              <code className="text-primary">{comp.domain}/robots.txt</code> and
              sitemap indexes. Select pages to monitor.
            </DialogDescription>
          </DialogHeader>

          {isDiscovering ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                Inspecting sitemap indexes & navigation tree...
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
              {discoveredRoutes.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No additional sitemap routes found. You can add routes
                  manually above.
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
                      className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                        isAlreadyTracked
                          ? "opacity-50 cursor-not-allowed bg-muted"
                          : isSelected
                            ? "border-primary bg-primary/5"
                            : "hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-5 w-5 items-center justify-center rounded border ${
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/30"
                          }`}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5" />}
                        </div>
                        <div>
                          <div className="font-mono text-sm font-medium">
                            {route.path}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {route.url}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className="capitalize text-[11px]"
                        >
                          {route.pageType}
                        </Badge>
                        {isAlreadyTracked && (
                          <Badge variant="secondary" className="text-[10px]">
                            Already Tracked
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          <DialogFooter className="flex items-center justify-between">
            <div className="text-xs text-muted-foreground">
              {selectedRoutes.size} selected
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDiscoverOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleAddDiscoveredBatch}
                disabled={selectedRoutes.size === 0 || isAddingBatch}
              >
                {isAddingBatch ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Adding...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-1.5 h-4 w-4" /> Add Selected
                    Routes
                  </>
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-6 md:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Current State</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <strong className="block mb-1">Headline</strong>
                <p className="text-muted-foreground">
                  &quot;{comp.currentHeadline}&quot;
                </p>
              </div>
              <div>
                <strong className="block mb-1">Positioning</strong>
                <p className="text-muted-foreground">
                  {comp.currentPositioning}
                </p>
              </div>
              <div>
                <strong className="block mb-1">Pricing</strong>
                <p className="text-muted-foreground">
                  {comp.currentPricingSummary}
                </p>
              </div>
              <div>
                <strong className="block mb-1">Feature Categories</strong>
                <div className="flex flex-wrap gap-2 mt-2">
                  {(comp.featureCategories || []).map((cat: string) => (
                    <Badge key={cat} variant="secondary">
                      {cat}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Changes</CardTitle>
              <Button variant="link" asChild>
                <Link href={`/app/changes?competitor=${comp.id}`}>
                  View all
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {displayedChanges.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-sm">
                  No changes detected yet. Click &quot;Scan All Pages&quot; to
                  run an immediate check.
                </div>
              ) : (
                <div className="space-y-4 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
                  {displayedChanges.slice(0, 5).map((change: any) => (
                    <div
                      key={change.id}
                      className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active"
                    >
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border bg-background shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10">
                        {change.isLocked ? (
                          <Lock className="w-3.5 h-3.5 text-amber-500" />
                        ) : (
                          <div
                            className={`w-2.5 h-2.5 rounded-full ${change.impact === "high" ? "bg-red-500" : change.impact === "medium" ? "bg-amber-500" : "bg-green-500"}`}
                          ></div>
                        )}
                      </div>
                      <Card className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 shadow-sm hover:shadow-md transition-shadow">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline" className="capitalize">
                              {change.type}
                            </Badge>
                            {change.isLocked && (
                              <Badge
                                variant="secondary"
                                className="text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                              >
                                🔒 Vault Pro
                              </Badge>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {format(
                              new Date(change.detectedAt),
                              "MMM d, h:mm a",
                            )}
                          </span>
                        </div>
                        {change.isLocked ? (
                          <button
                            type="button"
                            onClick={() => setIsPaywallOpen(true)}
                            className="text-left font-semibold text-sm hover:underline line-clamp-1 mb-1 text-foreground"
                          >
                            {change.title}
                          </button>
                        ) : (
                          <Link
                            href={
                              change.competitorId &&
                              !change.id.startsWith("gt-")
                                ? `/app/changes/${change.id}`
                                : `/app/vault/${encodeURIComponent(comp.domain)}`
                            }
                            className="font-semibold text-sm hover:underline line-clamp-1 mb-1"
                          >
                            {change.title}
                          </Link>
                        )}
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {change.aiExplanation}
                        </p>
                      </Card>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <PaywallModal
        open={isPaywallOpen}
        onOpenChange={setIsPaywallOpen}
        domainName={comp.name}
        lockedCount={
          vaultLockedCount > 0 ? vaultLockedCount : (vaultChangesCount ?? 0)
        }
      />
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
              <strong>{comp?.name}</strong> ({comp?.domain})? All tracked
              routes, historical visual snapshots, and detected change timelines
              will be permanently removed. This action cannot be undone.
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
              {isDeletingCompetitor ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete Competitor"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
