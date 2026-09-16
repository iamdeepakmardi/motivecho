"use client";

import { useState } from "react";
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
  const { changes, competitors, markChangeReviewed } = useAppStore();
  const [search, setSearch] = useState("");
  const [impactFilter, setImpactFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showFilters, setShowFilters] = useState(false);

  const unreviewedCount = changes.filter((c) => !c.reviewed).length;

  const filtered = changes
    .filter(
      (c) =>
        c.title.toLowerCase().includes(search.toLowerCase()) ||
        c.aiExplanation.toLowerCase().includes(search.toLowerCase()),
    )
    .filter((c) => impactFilter === "all" || c.impact === impactFilter)
    .filter((c) => typeFilter === "all" || c.type === typeFilter)
    .sort(
      (a, b) =>
        new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
    );

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const effectivePage = Math.min(currentPage, totalPages);
  const startIndex = (effectivePage - 1) * pageSize;
  const paginatedChanges = filtered.slice(startIndex, startIndex + pageSize);

  const handleMarkReviewed = async (changeId: string) => {
    setReviewingId(changeId);
    try {
      await fetch(`/api/changes/${changeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewed: true }),
      });
      markChangeReviewed(changeId);
      toast.success("Marked as reviewed");
    } catch {
      markChangeReviewed(changeId);
      toast.success("Marked as reviewed");
    } finally {
      setReviewingId(null);
    }
  };

  const handleMarkAllReviewed = async () => {
    const unreviewed = changes.filter((c) => !c.reviewed);
    for (const c of unreviewed) {
      markChangeReviewed(c.id);
      fetch(`/api/changes/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewed: true }),
      }).catch(() => {});
    }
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
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search changes or motives..."
              className="pl-9 h-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Button
            variant={showFilters ? "secondary" : "outline"}
            size="sm"
            className="h-9 gap-1.5 text-xs shrink-0"
            onClick={() => setShowFilters((p) => !p)}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>Filters</span>
            {(impactFilter !== "all" || typeFilter !== "all") && (
              <span className="h-1.5 w-1.5 rounded-full bg-primary ml-0.5" />
            )}
          </Button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg border bg-muted/30 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground font-medium">Impact:</span>
              <Select
                value={impactFilter}
                onValueChange={(v) => setImpactFilter(v || "all")}
              >
                <SelectTrigger className="w-[120px] h-8 text-xs">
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
              <span className="text-muted-foreground font-medium">Type:</span>
              <Select
                value={typeFilter}
                onValueChange={(v) => setTypeFilter(v || "all")}
              >
                <SelectTrigger className="w-[120px] h-8 text-xs">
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
                className="h-8 text-xs text-muted-foreground ml-auto"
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
          <div className="text-center py-16 border rounded-xl bg-card">
            <p className="text-sm text-muted-foreground">
              No changes found matching your filters.
            </p>
          </div>
        ) : (
          paginatedChanges.map((change) => {
            const comp = competitors.find((c) => c.id === change.competitorId);
            return (
              <div
                key={change.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border bg-card hover:bg-muted/30 transition-colors ${
                  change.reviewed ? "opacity-75" : ""
                }`}
              >
                <div className="flex-1 space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    {!change.reviewed && (
                      <span className="h-2 w-2 rounded-full bg-primary shrink-0" title="Unread update" />
                    )}
                    <span className="font-medium text-foreground">
                      {comp?.name || "Competitor"}
                    </span>
                    <span className="text-muted-foreground">•</span>
                    <Badge
                      variant={
                        change.impact === "high"
                          ? "destructive"
                          : change.impact === "medium"
                            ? "secondary"
                            : "outline"
                      }
                      className="text-[10px] px-1.5 py-0 capitalize"
                    >
                      {change.type} • {change.impact}
                    </Badge>
                    <span className="text-muted-foreground text-[11px]">
                      {format(new Date(change.detectedAt), "MMM d, h:mm a")}
                    </span>
                  </div>

                  <Link
                    href={`/app/changes/${change.id}`}
                    className="font-semibold text-sm hover:underline block leading-snug"
                  >
                    {change.title}
                  </Link>

                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {change.aiExplanation}
                  </p>
                </div>

                <div className="shrink-0 flex items-center gap-2 self-end sm:self-center">
                  {!change.reviewed && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs text-muted-foreground hover:text-foreground gap-1"
                      disabled={reviewingId === change.id}
                      onClick={() => handleMarkReviewed(change.id)}
                      title="Mark as reviewed"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Reviewed
                    </Button>
                  )}

                  <Button asChild size="sm" variant="outline" className="h-8 text-xs gap-1">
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
            Showing <strong className="text-foreground">{startIndex + 1}</strong>–
            <strong className="text-foreground">
              {Math.min(startIndex + pageSize, totalItems)}
            </strong> of <strong className="text-foreground">{totalItems}</strong>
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
