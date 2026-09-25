"use client";

import { useState } from "react";
import {
  X,
  Globe,
  ArrowRight,
  Loader2,
  Sparkles,
  Search,
  CheckCircle2,
  FileCode,
  ArrowLeft,
  Plus,
  Compass,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  validateCandidateUrl,
  normalizePageUrl,
} from "@/lib/utils/canonicalize";
import { MAX_SURFACES_PER_COMPETITOR } from "@/lib/constants/quotas";

interface DiscoveredPage {
  url: string;
  path: string;
  pageType: string;
  label: string;
  priority: number;
  isRecommended: boolean;
}

interface DiscoveryData {
  canonicalDomain: string;
  domainName: string;
  sitemapUrl: string | null;
  pages: DiscoveredPage[];
}

export function AddCompetitorModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const router = useRouter();

  // Wizard steps: 'input' | 'checklist'
  const [step, setStep] = useState<"input" | "checklist">("input");
  const [domainInput, setDomainInput] = useState("");
  const [discovering, setDiscovering] = useState(false);
  const [enrolling, setEnrolling] = useState(false);

  // Discovered data
  const [discoveryData, setDiscoveryData] = useState<DiscoveryData | null>(
    null,
  );
  const [selectedUrls, setSelectedUrls] = useState<Set<string>>(new Set());

  // Custom URL entry
  const [customPath, setCustomPath] = useState("");
  const [showAddCustom, setShowAddCustom] = useState(false);

  if (!isOpen) return null;

  const handleReset = () => {
    setStep("input");
    setDomainInput("");
    setDiscoveryData(null);
    setSelectedUrls(new Set());
    setCustomPath("");
    setShowAddCustom(false);
    onClose();
  };

  // Step 1: Scan competitor sitemap and pages
  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainInput.trim()) {
      toast.error("Please enter a competitor website URL");
      return;
    }

    setDiscovering(true);
    try {
      const res = await fetch("/api/domains/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: domainInput.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to discover competitor pages");
      }

      setDiscoveryData(data);

      // Pre-select recommended pages by default, capped at MAX_SURFACES_PER_COMPETITOR (5)
      const sortedPages = [...(data.pages as DiscoveredPage[])].sort((a, b) => {
        if (a.isRecommended && !b.isRecommended) return -1;
        if (!a.isRecommended && b.isRecommended) return 1;
        return (b.priority || 0) - (a.priority || 0);
      });

      const defaultSelected = new Set<string>();
      for (const page of sortedPages) {
        if (defaultSelected.size >= MAX_SURFACES_PER_COMPETITOR) break;
        if (page.isRecommended) {
          defaultSelected.add(page.url);
        }
      }

      // If none was recommended, select at least the first up to 5
      if (defaultSelected.size === 0 && sortedPages.length > 0) {
        sortedPages
          .slice(0, MAX_SURFACES_PER_COMPETITOR)
          .forEach((p: DiscoveredPage) => defaultSelected.add(p.url));
      }

      setSelectedUrls(defaultSelected);
      setStep("checklist");
    } catch (err: any) {
      toast.error(err.message || "Failed to discover competitor pages");
    } finally {
      setDiscovering(false);
    }
  };

  // Toggle page selection in checklist with 5 surfaces cap
  const togglePageSelection = (url: string) => {
    setSelectedUrls((prev) => {
      const next = new Set(prev);
      if (next.has(url)) {
        next.delete(url);
      } else {
        if (next.size >= MAX_SURFACES_PER_COMPETITOR) {
          toast.error(
            `Free tier includes up to ${MAX_SURFACES_PER_COMPETITOR} surfaces per competitor`,
          );
          return prev;
        }
        next.add(url);
      }
      return next;
    });
  };

  const handleSelectTop5 = () => {
    if (!discoveryData) return;
    const sorted = [...discoveryData.pages].sort((a, b) => {
      if (a.isRecommended && !b.isRecommended) return -1;
      if (!a.isRecommended && b.isRecommended) return 1;
      return (b.priority || 0) - (a.priority || 0);
    });
    const rec = new Set<string>();
    for (const p of sorted) {
      if (rec.size >= MAX_SURFACES_PER_COMPETITOR) break;
      if (p.isRecommended) rec.add(p.url);
    }
    if (rec.size === 0) {
      sorted
        .slice(0, MAX_SURFACES_PER_COMPETITOR)
        .forEach((p) => rec.add(p.url));
    }
    setSelectedUrls(rec);
  };

  const handleClearSelection = () => {
    setSelectedUrls(new Set());
  };

  // Add custom URL
  const handleAddCustomPage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPath.trim() || !discoveryData) return;

    let path = customPath.trim();
    let newUrl = "";
    if (/^https?:\/\//i.test(path)) {
      newUrl = path;
      try {
        const parsed = new URL(path);
        path = parsed.pathname.replace(/\/$/, "") || "/";
      } catch {
        path = "/";
      }
    } else {
      if (!path.startsWith("/")) path = `/${path}`;
      newUrl = `https://${discoveryData.canonicalDomain}${path}`;
    }

    const validation = validateCandidateUrl(newUrl);
    if (!validation.isValid) {
      toast.error(validation.error || "Invalid page URL");
      return;
    }

    const normalizedUrl = normalizePageUrl(
      newUrl,
      discoveryData.canonicalDomain,
    );

    if (!discoveryData.pages.some((p) => p.url === normalizedUrl)) {
      const newPage: DiscoveredPage = {
        url: normalizedUrl,
        path,
        pageType: "custom",
        label: "Custom Surface",
        priority: 70,
        isRecommended: true,
      };

      setDiscoveryData({
        ...discoveryData,
        pages: [newPage, ...discoveryData.pages],
      });

      setSelectedUrls((prev) => new Set(prev).add(normalizedUrl));
      toast.success(`Added ${path} to monitor list`);
    } else {
      setSelectedUrls((prev) => new Set(prev).add(normalizedUrl));
      toast.info(`Surface ${path} is already in the list`);
    }

    setCustomPath("");
    setShowAddCustom(false);
  };

  // Step 2: Enroll with selected pages
  const handleFinalEnroll = async () => {
    if (!discoveryData) return;

    if (selectedUrls.size === 0) {
      toast.error("Please select at least one page to monitor");
      return;
    }

    setEnrolling(true);
    try {
      const selectedPagesList = discoveryData.pages
        .filter((p) => selectedUrls.has(p.url))
        .map((p) => ({
          url: p.url,
          pageType: p.pageType,
        }));

      const allDiscoveredList = discoveryData.pages.map((p) => ({
        url: p.url,
        pageType: p.pageType,
      }));

      const res = await fetch("/api/domains/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: discoveryData.canonicalDomain,
          selectedPages: selectedPagesList,
          allDiscoveredPages: allDiscoveredList,
          pages: selectedPagesList,
          sitemapUrl: discoveryData.sitemapUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to enroll competitor");
      }

      if (data.backfilledPagesCount > 0) {
        toast.success(data.message, {
          icon: <Sparkles className="h-4 w-4 text-purple-600" />,
          duration: 5000,
        });
      } else {
        toast.success(data.message);
      }

      handleReset();
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to add competitor");
    } finally {
      setEnrolling(false);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in">
      <div className="bg-white w-full max-w-lg rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden animate-slide-up-fade">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200/80 bg-neutral-50/70">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-900 text-white">
              <Globe className="h-3.5 w-3.5" />
            </div>
            <div>
              <h3 className="font-display font-semibold text-neutral-900 text-sm">
                {step === "input"
                  ? "Add Competitor to Radar"
                  : `Configure ${discoveryData?.domainName || "Competitor"}`}
              </h3>
            </div>
          </div>
          <button
            onClick={handleReset}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* STEP 1: Single URL Input */}
        {step === "input" && (
          <form onSubmit={handleDiscover} className="p-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-neutral-800 uppercase tracking-wider mb-2">
                Competitor Website URL
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  autoFocus
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  placeholder="e.g. stripe.com or https://resend.com"
                  className="w-full rounded-xl border border-neutral-200 px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-4 focus:ring-neutral-100 transition-all"
                />
              </div>
              <p className="mt-2 text-xs text-neutral-500 leading-relaxed">
                Just provide the website URL. Our autonomous crawler
                automatically scans{" "}
                <span className="font-mono text-neutral-700 font-semibold">
                  sitemap.xml
                </span>{" "}
                and discovers all relevant surfaces to monitor.
              </p>
            </div>

            <div className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-3.5 flex items-start gap-3 text-xs text-neutral-600">
              <Compass className="h-4 w-4 text-neutral-900 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-neutral-900 block mb-0.5">
                  Autonomous Daily Sitemap Monitoring
                </span>
                We sync sitemaps every 24 hours to alert you the instant a
                competitor launches a new product, changelog, or pricing tier.
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={discovering}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black bg-black px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 disabled:opacity-50 transition-all cursor-pointer"
              >
                {discovering ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Discovering Sitemaps & Surfaces...</span>
                  </>
                ) : (
                  <>
                    <Search className="h-3.5 w-3.5" />
                    <span>Find Pages & Sitemaps</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* STEP 2: Discovered Pages Checklist */}
        {step === "checklist" && discoveryData && (
          <div className="p-6 space-y-5">
            {/* Competitor Overview & Sitemap Status Pill */}
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-neutral-200/80 bg-neutral-50/50">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-neutral-900 text-white font-bold text-xs flex items-center justify-center uppercase">
                  {discoveryData.domainName.charAt(0)}
                </div>
                <div>
                  <h4 className="font-semibold text-sm text-neutral-900">
                    {discoveryData.domainName}
                  </h4>
                  <p className="text-[11px] font-mono text-neutral-500">
                    {discoveryData.canonicalDomain}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 text-[11px] font-mono font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2.5 py-1 rounded-full">
                <FileCode className="h-3 w-3" />
                <span>
                  {discoveryData.sitemapUrl
                    ? `Sitemap: ${discoveryData.sitemapUrl.split("/").pop()}`
                    : "Nav routes"}
                </span>
              </div>
            </div>

            {/* Checklist Controls */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-neutral-800 uppercase tracking-wider">
                  Select Surfaces
                </span>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                  {selectedUrls.size} / {MAX_SURFACES_PER_COMPETITOR} selected
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
                <button
                  type="button"
                  onClick={handleSelectTop5}
                  className="hover:text-neutral-900 transition-colors cursor-pointer"
                >
                  Select Top 5 Recommended
                </button>
                <span>&bull;</span>
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="hover:text-neutral-900 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Scrollable Checklist */}
            <div className="rounded-xl border border-neutral-200 divide-y divide-neutral-100 max-h-64 overflow-y-auto">
              {discoveryData.pages.map((page) => {
                const isSelected = selectedUrls.has(page.url);
                const isCapped =
                  !isSelected &&
                  selectedUrls.size >= MAX_SURFACES_PER_COMPETITOR;

                return (
                  <label
                    key={page.url}
                    title={
                      isCapped
                        ? "Free tier includes up to 5 surfaces per competitor"
                        : undefined
                    }
                    className={`flex items-center justify-between p-3 transition-colors ${
                      isCapped
                        ? "opacity-50 cursor-not-allowed bg-neutral-50/20"
                        : "cursor-pointer"
                    } ${
                      isSelected ? "bg-neutral-50/80" : "hover:bg-neutral-50/40"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={isCapped}
                        onChange={() => togglePageSelection(page.url)}
                        className={`h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900 ${
                          isCapped ? "cursor-not-allowed" : "cursor-pointer"
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-medium text-neutral-900 truncate">
                            {page.path}
                          </span>
                          {page.isRecommended && (
                            <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 border border-purple-100 px-1.5 py-0.2 rounded">
                              Recommended
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-neutral-500 block truncate">
                          {page.label}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded border shrink-0 ${getBadgeStyle(
                        page.pageType,
                      )}`}
                    >
                      {page.pageType}
                    </span>
                  </label>
                );
              })}
            </div>

            {/* Custom URL add toggle */}
            {!showAddCustom ? (
              <button
                type="button"
                onClick={() => setShowAddCustom(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 hover:text-neutral-900 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add unlisted custom page URL</span>
              </button>
            ) : (
              <form
                onSubmit={handleAddCustomPage}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={customPath}
                  onChange={(e) => setCustomPath(e.target.value)}
                  placeholder="/features/analytics or /enterprise"
                  className="flex-1 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs text-neutral-900 font-mono focus:border-neutral-900 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-semibold hover:bg-neutral-800"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddCustom(false)}
                  className="px-2 py-1.5 text-xs text-neutral-400 hover:text-neutral-600"
                >
                  Cancel
                </button>
              </form>
            )}

            {/* Action Bar */}
            <div className="pt-2 flex items-center justify-between border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setStep("input")}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Change URL</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleFinalEnroll}
                  disabled={enrolling || selectedUrls.size === 0}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-black bg-black px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {enrolling ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Enrolling Radar...</span>
                    </>
                  ) : (
                    <>
                      <span>Start Monitoring {selectedUrls.size} Pages</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
