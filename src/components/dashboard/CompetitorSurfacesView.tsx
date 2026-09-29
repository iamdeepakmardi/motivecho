"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Globe,
  ExternalLink,
  Maximize2,
  X,
  Camera,
  Plus,
  Loader2,
  AlertCircle,
  RotateCw,
  Search,
  Sparkles,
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
  catalogPages?: PageSurfaceData[];
  catalogCount?: number;
  maxSurfacesAllowed?: number;
}

export function CompetitorSurfacesView({
  domainId,
  domainName,
  activePages = [],
  catalogPages = [],
  maxSurfacesAllowed = 5,
}: CompetitorSurfacesViewProps) {
  const router = useRouter();

  // Local state for immediate optimistic updates
  const [activeList, setActiveList] = useState<PageSurfaceData[]>(activePages);
  const [catalogList, setCatalogList] =
    useState<PageSurfaceData[]>(catalogPages);

  // Modals
  const [isAddSurfaceOpen, setIsAddSurfaceOpen] = useState(false);
  const [selectedPage, setSelectedPage] = useState<PageSurfaceData | null>(
    null,
  );

  // Action progress states
  const [demotingId, setDemotingId] = useState<string | null>(null);
  const [addingSurface, setAddingSurface] = useState(false);
  const [recrawlingId, setRecrawlingId] = useState<string | null>(null);

  // Add Surface modal inputs
  const [newSurfaceUrl, setNewSurfaceUrl] = useState("");
  const [suggestionSearch, setSuggestionSearch] = useState("");

  const isQuotaFull = activeList.length >= maxSurfacesAllowed;

  // Stop monitoring an active surface
  const handleStopMonitoring = async (page: PageSurfaceData) => {
    setDemotingId(page.id);
    try {
      const res = await fetch(`/api/domains/${domainId}/pages/${page.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to stop monitoring surface");
      }

      setActiveList((prev) => prev.filter((p) => p.id !== page.id));
      setCatalogList((prev) => [page, ...prev]);

      toast.success("Stopped monitoring surface. Snapshots remain preserved.");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to stop monitoring surface");
    } finally {
      setDemotingId(null);
    }
  };

  // Recrawl an active surface immediately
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

  // Add a surface by URL or promote an existing unmonitored page
  const handleAddSurfaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSurfaceUrl.trim()) return;
    if (isQuotaFull) {
      toast.error(
        `Surface quota reached (${activeList.length}/${maxSurfacesAllowed})`,
      );
      return;
    }

    setAddingSurface(true);
    try {
      const res = await fetch(`/api/domains/${domainId}/pages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: newSurfaceUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add surface");
      }

      const createdOrPromoted: PageSurfaceData = data.page;
      setActiveList((prev) => {
        if (prev.some((p) => p.id === createdOrPromoted.id)) return prev;
        return [...prev, createdOrPromoted];
      });
      setCatalogList((prev) =>
        prev.filter((p) => p.id !== createdOrPromoted.id),
      );
      setNewSurfaceUrl("");
      setIsAddSurfaceOpen(false);
      toast.success(`Now monitoring ${createdOrPromoted.url}`);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to add surface");
    } finally {
      setAddingSurface(false);
    }
  };

  // Quick-add an unmonitored discovered page
  const handleQuickAdd = async (page: PageSurfaceData) => {
    if (isQuotaFull) {
      toast.error(
        `Surface quota reached (${activeList.length}/${maxSurfacesAllowed})`,
      );
      return;
    }

    setAddingSurface(true);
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
      setIsAddSurfaceOpen(false);
      toast.success(`Now monitoring ${page.url}`);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to monitor surface");
    } finally {
      setAddingSurface(false);
    }
  };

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

  const filteredSuggestions = catalogList.filter(
    (p) =>
      p.url.toLowerCase().includes(suggestionSearch.toLowerCase()) ||
      p.pageType.toLowerCase().includes(suggestionSearch.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      {/* Header bar with Quota pill and Add Surface button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h3 className="font-display font-bold text-base text-neutral-900 flex items-center gap-2">
            <Globe className="h-4 w-4 text-neutral-600" />
            <span>Monitored Surfaces</span>
          </h3>
          <span
            className={`text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full border ${
              isQuotaFull
                ? "bg-purple-50 text-purple-800 border-purple-200"
                : "bg-neutral-100 text-neutral-700 border-neutral-200"
            }`}
          >
            {activeList.length} / {maxSurfacesAllowed} Active
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsAddSurfaceOpen(true)}
          disabled={isQuotaFull}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-2xs transition-all ${
            isQuotaFull
              ? "bg-neutral-100 text-neutral-400 border border-neutral-200 cursor-not-allowed"
              : "bg-neutral-900 text-white hover:bg-neutral-800 cursor-pointer"
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{isQuotaFull ? "Surface Limit Reached" : "Add Surface"}</span>
        </button>
      </div>

      {/* Quota Notice if limit reached */}
      {isQuotaFull && (
        <div className="rounded-xl border border-purple-200/80 bg-purple-50/40 p-3 flex items-center justify-between gap-3 text-xs text-purple-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-purple-700 shrink-0" />
            <span>
              <strong>
                Surface quota reached ({maxSurfacesAllowed}/{maxSurfacesAllowed}
                ).
              </strong>{" "}
              All 5 active slots are continuously monitored. Stop monitoring an
              existing surface to add a new one.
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
            Add up to {maxSurfacesAllowed} surfaces (e.g. /pricing, /changelog)
            to capture screenshots and receive AI threat alerts.
          </p>
          <button
            type="button"
            onClick={() => setIsAddSurfaceOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-900 text-white text-xs font-semibold hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Surface</span>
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

            const isNotFound = page.lastCrawlStatus === "not_found";
            const isAuthRequired = page.lastCrawlStatus === "auth_required";
            const isCrawling =
              page.lastCrawlStatus === "crawling" || isRecrawling;

            return (
              <div
                key={page.id}
                className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Card Header */}
                  <div className="p-4 border-b border-neutral-100 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border shrink-0 ${getBadgeStyle(
                            page.pageType,
                          )}`}
                        >
                          {page.pageType}
                        </span>
                        <span className="text-[11px] font-mono text-neutral-400">
                          {page.crawlFrequency && page.crawlFrequency <= 60
                            ? "Hourly scan"
                            : page.crawlFrequency && page.crawlFrequency <= 360
                              ? "6h scan"
                              : "Daily scan"}
                        </span>
                      </div>
                      <a
                        href={page.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-mono font-medium text-neutral-900 hover:text-purple-600 flex items-center gap-1 truncate"
                        title={page.url}
                      >
                        <span className="truncate">{page.url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-neutral-400" />
                      </a>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRecrawl(page)}
                        disabled={isCrawling}
                        title="Capture fresh screenshot now"
                        className="p-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-600 hover:text-neutral-900 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <RotateCw
                          className={`h-3.5 w-3.5 ${
                            isCrawling ? "animate-spin text-purple-600" : ""
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Screenshot Thumbnail Preview */}
                  <div className="relative aspect-[16/10] bg-neutral-950 border-b border-neutral-100 overflow-hidden flex items-center justify-center">
                    {hasScreenshot ? (
                      <div
                        onClick={() => setSelectedPage(page)}
                        className="relative w-full h-full cursor-pointer group"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={latestWithScreenshot.screenshotUrl!}
                          alt={`${domainName} ${page.pageType}`}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white text-xs font-semibold">
                          <Maximize2 className="h-4 w-4" />
                          <span>Compare Diff</span>
                        </div>
                      </div>
                    ) : (
                      <div className="p-6 text-center space-y-2">
                        <Camera className="h-6 w-6 text-neutral-600 mx-auto" />
                        <p className="text-xs text-neutral-400">
                          {isCrawling
                            ? "Capturing initial screenshot..."
                            : isNotFound
                              ? "Surface returned 404 Not Found"
                              : isAuthRequired
                                ? "Surface requires login"
                                : page.lastCrawlStatus === "crawl_failed"
                                  ? "Capture limit reached (retrying next cycle)"
                                  : "Awaiting first screenshot"}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="p-3.5 bg-neutral-50/60 border-t border-neutral-100 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-neutral-500 font-mono">
                    {page.lastCrawledAt
                      ? `Scanned ${formatRelativeTime(page.lastCrawledAt)}`
                      : "Pending first scan"}
                  </span>

                  <div className="flex items-center gap-2">
                    {hasMultipleSnapshots && (
                      <button
                        type="button"
                        onClick={() => setSelectedPage(page)}
                        className="font-medium text-xs text-purple-700 hover:text-purple-900 cursor-pointer"
                      >
                        Visual Diff
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isDemoting}
                      onClick={() => handleStopMonitoring(page)}
                      className="text-xs text-neutral-400 hover:text-rose-600 transition-colors cursor-pointer"
                    >
                      {isDemoting ? "Removing..." : "Stop Monitoring"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ADD SURFACE MODAL */}
      {isAddSurfaceOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setIsAddSurfaceOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-neutral-200 w-full max-w-lg overflow-hidden shadow-2xl animate-slide-up-fade"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-neutral-200/80 bg-neutral-50/50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-900 text-white">
                  <Plus className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display font-semibold text-neutral-900 text-sm">
                    Add Surface for {domainName}
                  </h3>
                  <p className="text-[11px] text-neutral-500 font-mono">
                    {activeList.length} of {maxSurfacesAllowed} slots used
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddSurfaceOpen(false)}
                className="p-1 text-neutral-400 hover:text-neutral-900 rounded-md"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Custom URL Form */}
            <form onSubmit={handleAddSurfaceSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-800 uppercase tracking-wider mb-2">
                  Surface URL or Path
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="e.g. /pricing, /enterprise, or https://domain.com/security"
                    value={newSurfaceUrl}
                    onChange={(e) => setNewSurfaceUrl(e.target.value)}
                    className="flex-1 rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-100"
                  />
                  <button
                    type="submit"
                    disabled={addingSurface || !newSurfaceUrl.trim()}
                    className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                  >
                    {addingSurface ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <span>Monitor</span>
                    )}
                  </button>
                </div>
              </div>

              {/* Suggestions from discovered sitemap */}
              {catalogList.length > 0 && (
                <div className="pt-3 border-t border-neutral-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-neutral-700 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                      <span>Discovered from Sitemap</span>
                    </span>
                    <span className="text-[11px] text-neutral-400">
                      {catalogList.length} surfaces available
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="h-3.5 w-3.5 absolute left-3 top-2.5 text-neutral-400" />
                    <input
                      type="text"
                      placeholder="Filter discovered routes..."
                      value={suggestionSearch}
                      onChange={(e) => setSuggestionSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-neutral-200 text-xs text-neutral-800 placeholder:text-neutral-400 focus:outline-none"
                    />
                  </div>

                  <div className="max-h-44 overflow-y-auto divide-y divide-neutral-100 rounded-lg border border-neutral-200">
                    {filteredSuggestions.slice(0, 10).map((page) => (
                      <div
                        key={page.id}
                        className="p-2.5 flex items-center justify-between gap-2 hover:bg-neutral-50 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-mono text-neutral-900 truncate">
                            {page.url}
                          </p>
                          <span
                            className={`text-[9px] font-mono uppercase font-bold px-1.5 py-0.2 rounded border ${getBadgeStyle(
                              page.pageType,
                            )}`}
                          >
                            {page.pageType}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={addingSurface}
                          onClick={() => handleQuickAdd(page)}
                          className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Visual Diff Slider Modal */}
      {selectedPage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6"
          onClick={() => setSelectedPage(null)}
        >
          <div
            className="relative bg-white rounded-2xl border border-neutral-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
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
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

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
