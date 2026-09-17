"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import {
  Sparkles,
  Search,
  Globe,
  Clock,
  ChevronDown,
  Loader2,
  TrendingUp,
  Zap,
  AlertCircle,
  RefreshCw,
  Activity,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDistanceToNow } from "date-fns";
import { GlobalTimelineItem } from "@/lib/services/vault";
import { cn } from "@/lib/utils";

type ImpactFilter = "all" | "high" | "medium" | "low";
type CategoryFilter =
  | "all"
  | "pricing"
  | "messaging"
  | "product"
  | "infrastructure";

interface TimelineResponse {
  changes: GlobalTimelineItem[];
  total: number;
}

const impactConfig = {
  high: {
    label: "High Impact",
    className:
      "rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200",
    dot: "bg-red-500",
  },
  medium: {
    label: "Medium Impact",
    className:
      "rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200",
    dot: "bg-blue-500",
  },
  low: {
    label: "Low Impact",
    className:
      "rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-neutral-100 text-neutral-600 border border-neutral-200",
    dot: "bg-neutral-400",
  },
};

const categoryColors: Record<string, string> = {
  pricing: "bg-amber-50 text-amber-700 border-amber-200",
  messaging: "bg-purple-50 text-purple-700 border-purple-200",
  product: "bg-emerald-50 text-emerald-700 border-emerald-200",
  infrastructure: "bg-blue-50 text-blue-700 border-blue-200",
};

function ChangeCard({ change }: { change: GlobalTimelineItem }) {
  const [expanded, setExpanded] = useState(false);
  const impact = impactConfig[change.impact] || impactConfig.medium;
  const categoryClass =
    categoryColors[change.changeType?.toLowerCase()] ||
    "bg-neutral-100 text-neutral-600 border-neutral-200";

  return (
    <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden">
      {/* Card Header */}
      <div className="flex items-start justify-between gap-4 p-5">
        <div className="flex items-start gap-3 min-w-0">
          {/* Domain favicon */}
          <div className="h-9 w-9 rounded-lg border border-neutral-200 bg-neutral-50 flex items-center justify-center overflow-hidden shrink-0 mt-0.5">
            <Image
              src={`https://${change.domain}/favicon.ico`}
              alt={change.domain}
              width={18}
              height={18}
              unoptimized
              className="h-4 w-4 object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
            <Globe className="h-4 w-4 text-muted-foreground hidden" />
          </div>

          <div className="min-w-0">
            {/* Domain + timestamp */}
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-xs font-mono font-semibold text-neutral-800 uppercase tracking-wide">
                {change.domain}
              </span>
              <span className="h-1 w-1 rounded-full bg-neutral-300" />
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground font-mono">
                <Clock className="h-3 w-3" />
                {change.detectedAt
                  ? formatDistanceToNow(new Date(change.detectedAt), {
                      addSuffix: true,
                    })
                  : "Unknown"}
              </span>
            </div>

            {/* Title */}
            <p className="text-sm font-semibold text-neutral-900 leading-snug line-clamp-2">
              {change.title}
            </p>
          </div>
        </div>

        {/* Badges */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span className={impact.className}>{impact.label}</span>
          {change.changeType && (
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold border capitalize",
                categoryClass,
              )}
            >
              {change.changeType}
            </span>
          )}
        </div>
      </div>

      {/* AI Explanation */}
      {change.aiExplanation && (
        <div className="mx-5 mb-4 rounded-xl border border-purple-200 bg-purple-50/40 px-4 py-3 space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="flex size-4 items-center justify-center rounded border border-purple-200 bg-purple-500 text-white shadow-xs shrink-0">
              <Sparkles className="size-2.5" />
            </span>
            <span className="text-[10px] font-mono font-semibold text-purple-700 uppercase tracking-wider">
              AI Motive Analysis
            </span>
          </div>
          <p className="text-xs text-purple-800/80 leading-relaxed">
            {change.aiExplanation}
          </p>
        </div>
      )}

      {/* Before / After Snippets */}
      {(change.beforeSnippet || change.afterSnippet) && (
        <div className="mx-5 mb-4">
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1.5 text-[11px] font-mono font-semibold text-neutral-500 hover:text-neutral-800 transition-colors mb-2"
          >
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-200",
                expanded && "rotate-180",
              )}
            />
            {expanded ? "Hide" : "Show"} before / after diff
          </button>
          {expanded && (
            <div className="grid grid-cols-2 gap-3">
              {change.beforeSnippet && (
                <div className="rounded-lg border border-red-200/70 bg-red-50/30 p-3">
                  <div className="text-[10px] font-mono font-semibold text-red-600 uppercase mb-1.5">
                    Before
                  </div>
                  <pre className="text-[11px] font-mono text-neutral-700 whitespace-pre-wrap leading-relaxed line-clamp-4">
                    {change.beforeSnippet}
                  </pre>
                </div>
              )}
              {change.afterSnippet && (
                <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/30 p-3">
                  <div className="text-[10px] font-mono font-semibold text-emerald-700 uppercase mb-1.5">
                    After
                  </div>
                  <pre className="text-[11px] font-mono text-neutral-700 whitespace-pre-wrap leading-relaxed line-clamp-4">
                    {change.afterSnippet}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Screenshots (thumbnail strip) */}
      {(change.beforeScreenshotUrl || change.afterScreenshotUrl) && (
        <div className="mx-5 mb-5 flex gap-3">
          {change.beforeScreenshotUrl && (
            <a
              href={change.beforeScreenshotUrl}
              target="_blank"
              rel="noreferrer"
              className="group relative"
            >
              <div className="rounded-lg overflow-hidden border border-red-200/60 w-28 h-16 bg-neutral-100">
                <Image
                  src={change.beforeScreenshotUrl}
                  alt="Before screenshot"
                  fill
                  unoptimized
                  className="object-cover object-top group-hover:scale-105 transition-transform duration-200"
                />
              </div>
              <span className="text-[9px] font-mono text-neutral-500 mt-0.5 block">
                BEFORE
              </span>
            </a>
          )}
          {change.afterScreenshotUrl && (
            <a
              href={change.afterScreenshotUrl}
              target="_blank"
              rel="noreferrer"
              className="group relative"
            >
              <div className="rounded-lg overflow-hidden border border-emerald-200/60 w-28 h-16 bg-neutral-100">
                <Image
                  src={change.afterScreenshotUrl}
                  alt="After screenshot"
                  fill
                  unoptimized
                  className="object-cover object-top group-hover:scale-105 transition-transform duration-200"
                />
              </div>
              <span className="text-[9px] font-mono text-neutral-500 mt-0.5 block">
                AFTER
              </span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminIntelligenceStreamPage() {
  const [data, setData] = useState<TimelineResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [impactFilter, setImpactFilter] = useState<ImpactFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");

  const fetchChanges = useCallback(
    async (refresh = false) => {
      if (refresh) setIsRefreshing(true);
      try {
        const params = new URLSearchParams({ limit: "60" });
        if (impactFilter !== "all") params.set("impact", impactFilter);
        if (categoryFilter !== "all") params.set("category", categoryFilter);
        if (searchQuery.trim()) params.set("search", searchQuery.trim());

        const res = await fetch(`/api/admin/vault/timeline?${params}`);
        const json = await res.json();
        if (json.success && json.data) {
          setData(json.data);
        }
      } catch (err) {
        console.warn("Failed to fetch timeline:", err);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [impactFilter, categoryFilter, searchQuery],
  );

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const params = new URLSearchParams({ limit: "60" });
        if (impactFilter !== "all") params.set("impact", impactFilter);
        if (categoryFilter !== "all") params.set("category", categoryFilter);
        if (searchQuery.trim()) params.set("search", searchQuery.trim());
        const res = await fetch(`/api/admin/vault/timeline?${params}`);
        const json = await res.json();
        if (!ignore && json.success && json.data) {
          setData(json.data);
        }
      } catch (err) {
        console.warn("Failed to fetch timeline:", err);
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [impactFilter, categoryFilter, searchQuery]);

  const changes = data?.changes || [];
  const highCount = changes.filter((c) => c.impact === "high").length;
  const uniqueDomains = new Set(changes.map((c) => c.domain)).size;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-[11px] font-mono font-semibold text-neutral-700 mb-2 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            LIVE INTELLIGENCE STREAM
          </div>
          <h1 className="text-2xl font-display font-medium tracking-tight text-neutral-900">
            Global Intelligence Stream
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Real-time feed of all detected competitor moves across every tracked
            domain.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs shrink-0"
          onClick={() => fetchChanges(true)}
          disabled={isRefreshing}
        >
          {isRefreshing ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <RefreshCw className="h-3 w-3" />
          )}
          Refresh
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          {
            label: "Total Changes",
            value: isLoading ? "—" : (data?.total ?? changes.length),
            icon: <Activity />,
            accent: "text-neutral-900",
          },
          {
            label: "High Impact",
            value: isLoading ? "—" : highCount,
            icon: <AlertCircle />,
            accent: "text-red-600",
          },
          {
            label: "Domains Active",
            value: isLoading ? "—" : uniqueDomains,
            icon: <Globe />,
            accent: "text-emerald-600",
          },
          {
            label: "Avg per Domain",
            value: isLoading
              ? "—"
              : uniqueDomains > 0
                ? Math.round(changes.length / uniqueDomains)
                : 0,
            icon: <TrendingUp />,
            accent: "text-blue-600",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-xs"
          >
            <div className="text-[11px] font-mono text-neutral-500 uppercase tracking-wider mb-1">
              {kpi.label}
            </div>
            <div
              className={cn("text-2xl font-bold tracking-tight", kpi.accent)}
            >
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-xs space-y-3">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search by domain, company, or keyword..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-8 text-xs bg-neutral-50/50"
          />
        </div>

        {/* Filter chips row */}
        <div className="flex flex-wrap gap-3 items-center">
          {/* Impact */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono font-semibold text-neutral-400 uppercase">
              Impact:
            </span>
            {(["all", "high", "medium", "low"] as ImpactFilter[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setImpactFilter(v)}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition-all",
                  impactFilter === v
                    ? "bg-neutral-900 text-white border-neutral-900"
                    : "bg-neutral-100/80 text-neutral-600 border-transparent hover:text-neutral-900",
                )}
              >
                {v === "all" ? "All" : v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>

          {/* Category */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono font-semibold text-neutral-400 uppercase">
              Category:
            </span>
            {(
              [
                "all",
                "pricing",
                "messaging",
                "product",
                "infrastructure",
              ] as CategoryFilter[]
            ).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCategoryFilter(v)}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition-all capitalize",
                  categoryFilter === v
                    ? "bg-neutral-900 text-white border-neutral-900"
                    : "bg-neutral-100/80 text-neutral-600 border-transparent hover:text-neutral-900",
                )}
              >
                {v === "all" ? "All" : v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Change Cards Feed */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-xs font-mono text-muted-foreground">
            Loading intelligence stream...
          </p>
        </div>
      ) : changes.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-12 text-center shadow-xs">
          <Zap className="h-8 w-8 text-muted-foreground mx-auto mb-3 opacity-40" />
          <p className="text-sm font-medium text-neutral-700">
            No changes found
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Try adjusting your filters or trigger a sync from the Sites
            Registry.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-mono text-neutral-500">
              {changes.length} change{changes.length !== 1 ? "s" : ""} in stream
              {impactFilter !== "all" || categoryFilter !== "all" || searchQuery
                ? " (filtered)"
                : ""}
            </p>
          </div>
          {changes.map((change) => (
            <ChangeCard key={change.id} change={change} />
          ))}
        </div>
      )}
    </div>
  );
}
