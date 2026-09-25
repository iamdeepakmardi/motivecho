"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Globe,
  ExternalLink,
  Maximize2,
  X,
  Camera,
  Clock,
  CheckCircle2,
  Sparkles,
  Database,
  Search,
  Archive,
  Plus,
  Loader2,
  AlertCircle,
  RotateCw,
} from "lucide-react";
import { toast } from "sonner";
import { formatRelativeTime } from "@/lib/utils";
import { ImageDiffSlider } from "@/components/dashboard/ImageDiffSlider";

export interface SnapshotData {
  id: string;
  createdAt: Date | string;
  screenshotUrl: string | null;
  httpStatus: number;
  sha256Hash?: string;
}

export interface PageSurfaceData {
  id: string;
  url: string;
  pageType: string;
  crawlFrequency?: number;
  lastCrawlStatus?: string;
  lastCrawledAt?: Date | string | null;
  snapshots?: SnapshotData[];
}

interface CompetitorSurfacesViewProps {
  domainId: string;
  domainName: string;
  activePages: PageSurfaceData[];
  catalogPages: PageSurfaceData[];
  catalogCount: number;
  maxSurfacesAllowed?: number;
}

export function CompetitorSurfacesView({
  domainId,
  domainName,
  activePages = [],
  catalogPages = [],
  catalogCount = 0,
  maxSurfacesAllowed = 10,
}: CompetitorSurfacesViewProps) {
  const router = useRouter();

  // Local state for immediate optimistic updates
  const [activeList, setActiveList] = useState<PageSurfaceData[]>(activePages);
  const [catalogList, setCatalogList] =
    useState<PageSurfaceData[]>(catalogPages);
  const [vaultCount, setVaultCount] = useState<number>(catalogCount);

  // Modals & Drawers
  const [isVaultOpen, setIsVaultOpen] = useState(false);
  const [selectedPage, setSelectedPage] = useState<PageSurfaceData | null>(
    null,
  );

  // Action progress states
  const [demotingId, setDemotingId] = useState<string | null>(null);
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const [recrawlingId, setRecrawlingId] = useState<string | null>(null);

  // Vault drawer search & filter
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const isQuotaFull = activeList.length >= maxSurfacesAllowed;

  // Filter catalog pages in vault drawer
  const filteredCatalogPages = useMemo(() => {
    return catalogList.filter((page) => {
      const matchesSearch =
        page.url.toLowerCase().includes(searchQuery.toLowerCase()) ||
        page.pageType.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      if (selectedCategory === "all") return true;
      if (selectedCategory === "changelog") {
        return (
          page.pageType === "changelog" ||
          page.pageType === "changelog_hub" ||
          page.pageType === "changelog_leaf"
        );
      }
      return page.pageType === selectedCategory;
    });
  }, [catalogList, searchQuery, selectedCategory]);

  // Demote an active monitored surface back to Vault catalog
  const handleDemote = async (page: PageSurfaceData) => {
    setDemotingId(page.id);
    try {
      const res = await fetch(`/api/domains/${domainId}/pages/${page.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to demote surface");
      }

      setActiveList((prev) => prev.filter((p) => p.id !== page.id));
      setCatalogList((prev) => [page, ...prev]);
      setVaultCount((prev) => prev + 1);

      toast.success(
        "Surface demoted to Vault catalog. Snapshots remain preserved.",
      );
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to demote surface");
    } finally {
      setDemotingId(null);
    }
  };

  // Recrawl an active surface immediately and capture visual snapshot
  const handleRecrawl = async (page: PageSurfaceData) => {
    setRecrawlingId(page.id);
    try {
      const res = await fetch(
        `/api/domains/${domainId}/pages/${page.id}/recrawl`,
        { method: "POST" },
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to trigger recrawl");
      }
      toast.success(
        "Capture initiated! Headless browser is capturing a fresh snapshot.",
      );
      setActiveList((prev) =>
        prev.map((p) =>
          p.id === page.id ? { ...p, lastCrawlStatus: "crawling" } : p,
        ),
      );
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to trigger recrawl");
    } finally {
      setRecrawlingId(null);
    }
  };

  // Promote an unmetered Vault catalog page to active monitored surface
  const handlePromote = async (page: PageSurfaceData) => {
    if (activeList.length >= maxSurfacesAllowed) {
      toast.error(
        `Surface quota reached (${activeList.length}/${maxSurfacesAllowed}). Demote an active surface first.`,
      );
      return;
    }

    setPromotingId(page.id);
    try {
      const res = await fetch(`/api/domains/${domainId}/pages/${page.id}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to monitor surface");
      }

      setCatalogList((prev) => prev.filter((p) => p.id !== page.id));
      setActiveList((prev) => [...prev, page]);
      setVaultCount((prev) => Math.max(0, prev - 1));

      toast.success(`Now monitoring ${page.url}. Automated crawl dispatched.`);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to monitor surface");
    } finally {
      setPromotingId(null);
    }
  };

  // Badge color helper
  const getBadgeStyle = (pageType: string) => {
    switch (pageType) {
      case "pricing":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "changelog":
      case "changelog_hub":
        return "bg-purple-50 text-purple-700 border-purple-200";
      case "changelog_leaf":
        return "bg-purple-50/70 text-purple-600 border-purple-200/60";
      case "homepage":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "features":
        return "bg-indigo-50 text-indigo-700 border-indigo-200";
      case "security":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "compare":
        return "bg-rose-50 text-rose-700 border-rose-200";
      default:
        return "bg-neutral-100 text-neutral-700 border-neutral-200";
    }
  };

  return (
    <div className="space-y-4">
      {/* Header bar with Quota pill and Vault Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h3 className="font-display font-bold text-base text-neutral-900 flex items-center gap-2">
            <Globe className="h-4 w-4 text-neutral-600" />
            <span>Monitored Surfaces & Live Snapshots</span>
          </h3>
          <span
            className={`text-xs font-mono font-semibold px-2 py-0.5 rounded-full border ${
              isQuotaFull
                ? "bg-purple-50 text-purple-800 border-purple-200"
                : "bg-neutral-100 text-neutral-700 border-neutral-200"
            }`}
          >
            {activeList.length} / {maxSurfacesAllowed} Active
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsVaultOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-800 shadow-2xs transition-all cursor-pointer"
          >
            <Database className="h-3.5 w-3.5 text-purple-600" />
            <span>Radar Vault Catalog ({vaultCount})</span>
          </button>
        </div>
      </div>

      {/* Quota Notification Banner if limit reached */}
      {isQuotaFull && (
        <div className="rounded-xl border border-purple-200/80 bg-purple-50/40 p-3 flex items-center justify-between gap-3 text-xs text-purple-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-purple-700 shrink-0" />
            <span>
              <strong>Surface quota reached (10/10).</strong> All active slots
              are actively receiving hourly crawls. Demote an active surface to
              activate another from the Vault.
            </span>
          </div>
        </div>
      )}

      {/* Active Monitored Surfaces Grid */}
      {activeList.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center space-y-3">
          <div className="h-10 w-10 rounded-xl bg-neutral-100 flex items-center justify-center text-neutral-400 mx-auto">
            <Globe className="h-5 w-5" />
          </div>
          <h4 className="text-sm font-semibold text-neutral-900">
            No active surfaces currently monitored
          </h4>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto">
            Select surfaces from the autonomous Radar Vault catalog to start
            capturing live screenshots and detecting strategic changes.
          </p>
          <button
            type="button"
            onClick={() => setIsVaultOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-900 text-white text-xs font-semibold hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <Database className="h-3.5 w-3.5" />
            <span>Browse Radar Vault Catalog</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {activeList.map((page) => {
            const validSnapshots = (page.snapshots ?? []).filter(
              (s) => s.screenshotUrl && s.screenshotUrl.trim().length > 0,
            );
            const latestWithScreenshot = validSnapshots[0];
            const hasMultipleSnapshots = validSnapshots.length >= 2;
            const hasScreenshot = Boolean(latestWithScreenshot);
            const isDemoting = demotingId === page.id;
            const isRecrawling = recrawlingId === page.id;

            const totalSnapshots = page.snapshots?.length || 0;
            const latestSnapshot = page.snapshots?.[0];

            const isNotFound =
              page.lastCrawlStatus === "not_found" ||
              latestSnapshot?.httpStatus === 404;

            const isAuthRequired =
              page.lastCrawlStatus === "auth_required" ||
              latestSnapshot?.httpStatus === 401 ||
              latestSnapshot?.httpStatus === 403;

            const isCrawlFailed =
              page.lastCrawlStatus === "crawl_failed" ||
              (typeof latestSnapshot?.httpStatus === "number" &&
                latestSnapshot.httpStatus >= 500);

            const isActivelyCrawling =
              isRecrawling ||
              page.lastCrawlStatus === "crawling" ||
              (!page.lastCrawledAt && totalSnapshots === 0);

            return (
              <div
                key={page.id}
                className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                {/* Header Bar */}
                <div className="p-3.5 bg-neutral-50/70 border-b border-neutral-100 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                    </div>
                    <span className="text-[11px] font-mono text-neutral-600 truncate bg-white px-2 py-0.5 rounded border border-neutral-200/70">
                      {page.url}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`font-semibold text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${getBadgeStyle(
                        page.pageType,
                      )}`}
                    >
                      {page.pageType}
                    </span>
                    <a
                      href={page.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-neutral-400 hover:text-neutral-700 p-1"
                      title="Open live URL"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                {/* Screenshot Visual Preview */}
                <div
                  onClick={() => {
                    if (hasScreenshot) {
                      setSelectedPage(page);
                    }
                  }}
                  className={`relative bg-neutral-900 aspect-[16/10] overflow-hidden group/thumb ${
                    hasScreenshot ? "cursor-pointer" : ""
                  }`}
                >
                  {hasScreenshot && latestWithScreenshot?.screenshotUrl ? (
                    <div className="relative w-full h-full">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={latestWithScreenshot.screenshotUrl}
                        alt={`${domainName} ${page.pageType} snapshot`}
                        className="w-full h-full object-cover object-top transition-transform duration-300 group-hover/thumb:scale-[1.02]"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-end justify-between p-4 text-white">
                        <span className="text-xs font-semibold flex items-center gap-1.5">
                          <Maximize2 className="h-3.5 w-3.5" />
                          {hasMultipleSnapshots
                            ? "Click to compare Before & After slider"
                            : "Click to inspect capture"}
                        </span>
                        <span className="text-[11px] font-mono opacity-80">
                          {formatRelativeTime(latestWithScreenshot.createdAt)}
                        </span>
                      </div>
                    </div>
                  ) : isNotFound ? (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-rose-50/50 border-b border-rose-100">
                      <div className="h-10 w-10 rounded-xl bg-rose-100 flex items-center justify-center text-rose-500 mb-2">
                        <AlertCircle className="h-5 w-5" />
                      </div>
                      <span className="text-xs font-semibold text-neutral-800">
                        Surface Not Found (HTTP 404)
                      </span>
                      <p className="text-[11px] text-neutral-500 mt-1 max-w-xs">
                        This URL returned 404. It may have been moved or removed by the competitor.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleDemote(page)}
                        className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-700 hover:text-rose-900 bg-white border border-rose-200/80 hover:bg-rose-50 px-2.5 py-1 rounded-lg transition-colors cursor-pointer shadow-2xs"
                      >
                        <Archive className="h-3 w-3" />
                        <span>Demote to Vault</span>
                      </button>
                    </div>
                  ) : isAuthRequired ? (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-amber-50/50 border-b border-amber-100">
                      <div className="h-10 w-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-600 mb-2">
                        <AlertCircle className="h-5 w-5" />
                      </div>
                      <span className="text-xs font-semibold text-neutral-800">
                        Protected Surface (HTTP 401/403)
                      </span>
                      <p className="text-[11px] text-neutral-500 mt-1 max-w-xs">
                        This surface requires authentication or automated requests are blocked.
                      </p>
                    </div>
                  ) : isActivelyCrawling ? (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-neutral-50 border-b border-neutral-100">
                      <div className="h-10 w-10 rounded-xl bg-neutral-100 flex items-center justify-center text-neutral-400 mb-2">
                        <Camera className="h-5 w-5 animate-pulse" />
                      </div>
                      <span className="text-xs font-semibold text-neutral-700">
                        Generating Visual Baseline
                      </span>
                      <p className="text-[11px] text-neutral-500 mt-1 max-w-xs">
                        Cloudflare headless browser is capturing the baseline snapshot.
                      </p>
                    </div>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-neutral-50 border-b border-neutral-100">
                      <div className="h-10 w-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 mb-2">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                      <span className="text-xs font-semibold text-neutral-800">
                        Active Monitoring (DOM & Text)
                      </span>
                      <p className="text-[11px] text-neutral-500 mt-1 max-w-xs">
                        Content changes are actively tracked. Capture an immediate visual snapshot below.
                      </p>
                      <button
                        type="button"
                        disabled={isRecrawling}
                        onClick={() => handleRecrawl(page)}
                        className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-700 hover:text-neutral-900 bg-white border border-neutral-200 hover:bg-neutral-50 px-2.5 py-1 rounded-lg transition-colors cursor-pointer shadow-2xs"
                      >
                        {isRecrawling ? (
                          <Loader2 className="h-3 w-3 animate-spin text-purple-600" />
                        ) : (
                          <Camera className="h-3 w-3 text-purple-600" />
                        )}
                        <span>Capture Visual Snapshot</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Footer Meta & Actions */}
                <div className="p-3.5 bg-white flex items-center justify-between gap-3 text-xs border-t border-neutral-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    {isNotFound ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200/60 px-2 py-0.5 rounded-full">
                        <AlertCircle className="h-3 w-3 text-rose-600" />
                        404 Not Found
                      </span>
                    ) : isAuthRequired ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/60 px-2 py-0.5 rounded-full">
                        <AlertCircle className="h-3 w-3 text-amber-600" />
                        Auth Required
                      </span>
                    ) : isCrawlFailed ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200/60 px-2 py-0.5 rounded-full">
                        <AlertCircle className="h-3 w-3 text-red-600" />
                        Crawl Failed
                      </span>
                    ) : isActivelyCrawling ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200/60 px-2 py-0.5 rounded-full">
                        <Clock className="h-3 w-3 text-amber-600 animate-spin" />
                        Crawling
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        Live
                      </span>
                    )}

                    <span className="text-neutral-400 text-[11px]">
                      {totalSnapshots}{" "}
                      {totalSnapshots === 1 ? "snapshot" : "snapshots"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {hasScreenshot && (
                      <button
                        type="button"
                        onClick={() => setSelectedPage(page)}
                        className={`inline-flex items-center gap-1 font-semibold text-xs px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                          hasMultipleSnapshots
                            ? "bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200"
                            : "text-neutral-800 hover:text-purple-600 bg-neutral-100 hover:bg-neutral-200/80"
                        }`}
                      >
                        {hasMultipleSnapshots ? (
                          <>
                            <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                            <span>Compare</span>
                          </>
                        ) : (
                          <>
                            <span>Inspect</span>
                            <Maximize2 className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    )}

                    {/* Recrawl Button */}
                    <button
                      type="button"
                      disabled={isRecrawling || isActivelyCrawling}
                      onClick={() => handleRecrawl(page)}
                      className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-900 p-1.5 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
                      title="Force fresh crawl and screenshot capture"
                    >
                      {isRecrawling ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-600" />
                      ) : (
                        <RotateCw className="h-3.5 w-3.5" />
                      )}
                      <span className="hidden sm:inline">Recrawl</span>
                    </button>

                    {/* Demote to Vault button */}
                    <button
                      type="button"
                      disabled={isDemoting}
                      onClick={() => handleDemote(page)}
                      className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-900 p-1.5 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
                      title="Demote to Vault catalog (Preserves all snapshots)"
                    >
                      {isDemoting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                      <span className="hidden sm:inline">Demote</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Radar Vault Catalog Drawer / Modal */}
      {isVaultOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6 animate-fade-in"
          onClick={() => setIsVaultOpen(false)}
        >
          <div
            className="relative bg-white rounded-2xl border border-neutral-200 w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl animate-slide-up-fade"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="p-4 sm:p-5 bg-neutral-50 border-b border-neutral-200/80 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-neutral-900 text-white flex items-center justify-center">
                  <Database className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="font-display font-semibold text-sm sm:text-base text-neutral-900">
                    Radar Vault Catalog — {domainName}
                  </h4>
                  <p className="text-xs text-neutral-500">
                    Autonomous sitemap index ({vaultCount} unmetered surfaces
                    discovered).
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsVaultOpen(false)}
                className="p-1.5 rounded-lg hover:bg-neutral-200/70 text-neutral-400 hover:text-neutral-900 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Quota & Search Bar Controls */}
            <div className="p-4 bg-white border-b border-neutral-100 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-neutral-700">
                  Surface Crawl Quota:
                </span>
                <span
                  className={`font-mono font-bold px-2 py-0.5 rounded ${
                    isQuotaFull
                      ? "bg-purple-100 text-purple-900"
                      : "bg-emerald-50 text-emerald-800"
                  }`}
                >
                  {activeList.length} / {maxSurfacesAllowed} Active Slots
                </span>
              </div>

              {isQuotaFull && (
                <div className="rounded-lg bg-amber-50 border border-amber-200/70 p-2.5 text-xs text-amber-800 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    You have reached the maximum of {maxSurfacesAllowed} active
                    monitored surfaces for this competitor. Demote an active
                    surface to free up a slot.
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search discovered URLs or categories..."
                    className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-neutral-900 font-mono text-neutral-900"
                  />
                </div>
              </div>

              {/* Category Filter Pills */}
              <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                {[
                  { key: "all", label: "All" },
                  { key: "pricing", label: "Pricing" },
                  { key: "changelog", label: "Changelog" },
                  { key: "features", label: "Features" },
                  { key: "security", label: "Security" },
                  { key: "compare", label: "Compare" },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setSelectedCategory(tab.key)}
                    className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                      selectedCategory === tab.key
                        ? "bg-neutral-900 text-white font-medium"
                        : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/70"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Catalog List */}
            <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 p-2">
              {filteredCatalogPages.length === 0 ? (
                <div className="p-8 text-center text-xs text-neutral-500">
                  {catalogList.length === 0
                    ? "All discovered surfaces are currently actively monitored."
                    : "No catalog surfaces matched your search filter."}
                </div>
              ) : (
                filteredCatalogPages.map((page) => {
                  const isPromoting = promotingId === page.id;
                  const snapshotCount = page.snapshots?.length ?? 0;

                  return (
                    <div
                      key={page.id}
                      className="p-3 hover:bg-neutral-50/70 rounded-xl transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-medium text-neutral-900 truncate">
                            {page.url}
                          </span>
                          <a
                            href={page.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-neutral-400 hover:text-neutral-700 shrink-0"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span
                            className={`text-[10px] font-mono font-semibold uppercase px-1.5 py-0.5 rounded border shrink-0 ${getBadgeStyle(
                              page.pageType,
                            )}`}
                          >
                            {page.pageType}
                          </span>
                          {snapshotCount > 0 && (
                            <span className="text-[10px] text-purple-700 bg-purple-50 px-1.5 py-0.2 rounded font-medium">
                              {snapshotCount}{" "}
                              {snapshotCount === 1 ? "snapshot" : "snapshots"}{" "}
                              in vault
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0">
                        <button
                          type="button"
                          disabled={isQuotaFull || isPromoting}
                          onClick={() => handlePromote(page)}
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                            isQuotaFull
                              ? "bg-neutral-100 text-neutral-400 cursor-not-allowed"
                              : "bg-neutral-900 text-white hover:bg-neutral-800 shadow-2xs"
                          }`}
                        >
                          {isPromoting ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Activating...</span>
                            </>
                          ) : isQuotaFull ? (
                            <span>Slots Full</span>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              <span>Monitor Surface</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Drawer Footer */}
            <div className="p-3.5 bg-neutral-50 border-t border-neutral-200/80 flex items-center justify-between text-xs text-neutral-500">
              <span>
                Showing {filteredCatalogPages.length} of {catalogList.length}{" "}
                catalog pages
              </span>
              <button
                type="button"
                onClick={() => setIsVaultOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Before & After Visual Comparison Modal */}
      {selectedPage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6"
          onClick={() => setSelectedPage(null)}
        >
          <div
            className="relative bg-white rounded-2xl border border-neutral-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header Bar */}
            <div className="p-4 bg-neutral-900 text-white flex items-center justify-between border-b border-neutral-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xs font-mono uppercase bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded font-bold shrink-0">
                  {selectedPage.pageType}
                </span>
                <span className="text-sm font-mono text-neutral-300 truncate">
                  {selectedPage.url}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={selectedPage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
                >
                  <span>Open Live Page</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedPage(null)}
                  className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
                  title="Close (Esc)"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal Body: ImageDiffSlider */}
            <div className="overflow-y-auto flex-1 p-4 sm:p-6 bg-neutral-50">
              {(() => {
                const valid = (selectedPage.snapshots ?? []).filter(
                  (s) => s.screenshotUrl && s.screenshotUrl.trim().length > 0,
                );
                const after = valid[0];
                const before = valid[1] || null;

                if (!after) {
                  return (
                    <div className="p-12 text-center text-neutral-500">
                      No screenshot captured yet.
                    </div>
                  );
                }

                return (
                  <ImageDiffSlider
                    beforeSnapshot={
                      before
                        ? {
                            screenshotUrl: before.screenshotUrl,
                            createdAt: before.createdAt,
                          }
                        : null
                    }
                    afterSnapshot={{
                      screenshotUrl: after.screenshotUrl,
                      createdAt: after.createdAt,
                    }}
                    title={`${domainName} — ${selectedPage.pageType}`}
                  />
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
