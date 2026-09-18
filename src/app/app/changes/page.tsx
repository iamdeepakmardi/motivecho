"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  Search,
  ExternalLink,
  Check,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  CheckCheck,
  Filter,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAppStore } from "@/lib/mock-data/store";
import { Change } from "@/lib/mock-data/types";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function ChangesList() {
  const {
    changes: storeChanges,
    competitors,
    markChangeReviewed,
  } = useAppStore();
  const [serverChanges, setServerChanges] = useState<Change[] | null>(null);
  const [serverTotal, setServerTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [impactFilter, setImpactFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showFilters, setShowFilters] = useState(false);

  // Fetch paginated changes from server API
  useEffect(() => {
    let active = true;
    const fetchPaginated = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(currentPage),
          pageSize: String(pageSize),
        });
        if (impactFilter !== "all") params.set("impact", impactFilter);
        if (typeFilter !== "all") params.set("type", typeFilter);

        const res = await fetch(`/api/changes?${params.toString()}`);
        const json = await res.json();
        if (active && json.success && Array.isArray(json.data)) {
          setServerChanges(json.data);
          if (json.pagination?.total !== undefined) {
            setServerTotal(json.pagination.total);
          }
        }
      } catch (err) {
        console.warn("Failed to fetch server paginated changes:", err);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchPaginated();
    return () => {
      active = false;
    };
  }, [currentPage, pageSize, impactFilter, typeFilter]);

  // Use server paginated slice if available, otherwise fallback to store
  const activeChanges = serverChanges || storeChanges;
  const unreviewedCount = (serverChanges || storeChanges).filter(
    (c) => !c.reviewed,
  ).length;

  const filtered = activeChanges
    .filter(
      (c) =>
        c.title.toLowerCase().includes(search.toLowerCase()) ||
        c.aiExplanation.toLowerCase().includes(search.toLowerCase()),
    )
    .filter((c) =>
      serverChanges
        ? true
        : impactFilter === "all" || c.impact === impactFilter,
    )
    .filter((c) =>
      serverChanges ? true : typeFilter === "all" || c.type === typeFilter,
    )
    .sort(
      (a, b) =>
        new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
    );

  const totalItems = serverTotal !== null ? serverTotal : filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const effectivePage = Math.min(currentPage, totalPages);
  const paginatedChanges = serverChanges
    ? filtered
    : filtered.slice(
        (effectivePage - 1) * pageSize,
        (effectivePage - 1) * pageSize + pageSize,
      );
  const startIndex = (effectivePage - 1) * pageSize;

  const handleMarkReviewed = async (changeId: string) => {
    setReviewingId(changeId);
    try {
      await fetch(`/api/changes/${changeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewed: true }),
      });
      markChangeReviewed(changeId);
      setServerChanges((prev) =>
        prev
          ? prev.map((c) => (c.id === changeId ? { ...c, reviewed: true } : c))
          : prev,
      );
      toast.success("Marked as reviewed");
    } catch {
      markChangeReviewed(changeId);
      toast.success("Marked as reviewed");
    } finally {
      setReviewingId(null);
    }
  };

  const handleMarkAllReviewed = async () => {
    const unreviewed = activeChanges.filter((c) => !c.reviewed);
    for (const c of unreviewed) {
      markChangeReviewed(c.id);
      fetch(`/api/changes/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewed: true }),
      }).catch(() => {});
    }
    setServerChanges((prev) =>
      prev ? prev.map((c) => ({ ...c, reviewed: true })) : prev,
    );
    toast.success("All changes marked as reviewed");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Detected Changes"
        description="All pricing, product, and messaging updates from your monitored competitors."
        action={
          unreviewedCount > 0 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllReviewed}
              className="gap-1.5 text-xs h-9"
            >
              <CheckCheck className="h-4 w-4 text-primary" />
              Mark All Reviewed ({unreviewedCount})
            </Button>
          ) : undefined
        }
      />

      {/* Clean Search & Subtle Filter Bar */}
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
            <Input
              placeholder="Search changes or motives..."
              className="pl-9 h-9 rounded-lg border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Button
            variant={showFilters ? "secondary" : "outline"}
            size="sm"
            className="h-9 gap-1.5 text-xs font-medium shrink-0"
            onClick={() => setShowFilters((p) => !p)}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>Filters</span>
            {(impactFilter !== "all" || typeFilter !== "all") && (
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 ml-0.5" />
            )}
          </Button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-xl border border-neutral-200/80 bg-white shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-neutral-600 dark:text-neutral-400 font-medium">
                Impact:
              </span>
              <Select
                value={impactFilter}
                onValueChange={(v) => setImpactFilter(v || "all")}
              >
                <SelectTrigger className="w-[120px] h-8 text-xs rounded-lg border-neutral-200 dark:border-neutral-800">
                  <SelectValue placeholder="Impact" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-neutral-600 dark:text-neutral-400 font-medium">
                Type:
              </span>
              <Select
                value={typeFilter}
                onValueChange={(v) => setTypeFilter(v || "all")}
              >
                <SelectTrigger className="w-[120px] h-8 text-xs rounded-lg border-neutral-200 dark:border-neutral-800">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="pricing">Pricing</SelectItem>
                  <SelectItem value="product">Product</SelectItem>
                  <SelectItem value="messaging">Messaging</SelectItem>
                  <SelectItem value="content">Content</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {(impactFilter !== "all" || typeFilter !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white ml-auto"
                onClick={() => {
                  setImpactFilter("all");
                  setTypeFilter("all");
                }}
              >
                Reset filters
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Changes List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="text-center py-16 rounded-2xl border border-neutral-200/80 bg-white dark:bg-neutral-900/50 dark:border-neutral-800">
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              No changes found matching your filters.
            </p>
          </div>
        ) : (
          paginatedChanges.map((change) => {
            const comp = competitors.find((c) => c.id === change.competitorId);
            return (
              <div
                key={change.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-neutral-200/80 bg-white shadow-xs hover:border-neutral-300 hover:shadow-md transition-all dark:bg-neutral-900/50 dark:border-neutral-800 dark:hover:border-neutral-700 ${
                  change.reviewed ? "opacity-75" : ""
                }`}
              >
                <div className="flex-1 space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    {!change.reviewed && (
                      <span
                        className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0"
                        title="Unread update"
                      />
                    )}
                    <span className="font-medium text-neutral-900 dark:text-neutral-100">
                      {comp?.name || "Competitor"}
                    </span>
                    <span className="text-neutral-300 dark:text-neutral-700">
                      •
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border capitalize ${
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
                      {format(new Date(change.detectedAt), "MMM d, h:mm a")}
                    </span>
                  </div>

                  <Link
                    href={`/app/changes/${change.id}`}
                    className="font-semibold text-sm text-neutral-900 hover:text-neutral-700 dark:text-neutral-100 dark:hover:text-neutral-300 block leading-snug"
                  >
                    {change.title}
                  </Link>

                  <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                    {change.aiExplanation}
                  </p>
                </div>

                <div className="shrink-0 flex items-center gap-2 self-end sm:self-center">
                  {!change.reviewed && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white gap-1"
                      disabled={reviewingId === change.id}
                      onClick={() => handleMarkReviewed(change.id)}
                      title="Mark as reviewed"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Reviewed
                    </Button>
                  )}

                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1 font-medium"
                  >
                    <Link href={`/app/changes/${change.id}`}>
                      Inspect Diff
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Clean Compact Pagination */}
      {totalItems > pageSize && (
        <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
          <span>
            Showing{" "}
            <strong className="text-foreground">{startIndex + 1}</strong>–
            <strong className="text-foreground">
              {Math.min(startIndex + pageSize, totalItems)}
            </strong>{" "}
            of <strong className="text-foreground">{totalItems}</strong>
          </span>

          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2"
              disabled={effectivePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <span className="px-2 font-medium">
              {effectivePage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2"
              disabled={effectivePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
