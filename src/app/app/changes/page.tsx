"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
import {
  Search,
  Filter,
  ExternalLink,
  Check,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export default function ChangesList() {
  const { changes, competitors, markChangeReviewed, syncFromBackend } =
    useAppStore();
  const [search, setSearch] = useState("");
  const [impactFilter, setImpactFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    void syncFromBackend();
  }, [syncFromBackend]);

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
      // Optimistically update store even if API fails
      markChangeReviewed(changeId);
      toast.success("Marked as reviewed");
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Detected Changes"
        description="All pricing, product, and messaging updates from your monitored competitors."
      />

      <div className="flex flex-col sm:flex-row items-center gap-4 bg-card p-4 border rounded-lg">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search changes..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="h-4 w-4 text-muted-foreground hidden sm:block" />
          <Select
            value={impactFilter}
            onValueChange={(v) => setImpactFilter(v || "all")}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Impact" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Impact</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={typeFilter}
            onValueChange={(v) => setTypeFilter(v || "all")}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="pricing">Pricing</SelectItem>
              <SelectItem value="product">Product</SelectItem>
              <SelectItem value="messaging">Messaging</SelectItem>
              <SelectItem value="content">Content</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4">
        {filtered.length === 0 ? (
          <div className="text-center py-12 border rounded-lg bg-card">
            <p className="text-muted-foreground">
              No changes found matching your filters.
            </p>
          </div>
        ) : (
          paginatedChanges.map((change) => {
            const comp = competitors.find((c) => c.id === change.competitorId);
            return (
              <div
                key={change.id}
                className={`flex flex-col sm:flex-row sm:items-start gap-4 p-5 bg-card border rounded-lg hover:border-primary/50 transition-colors ${change.reviewed ? "opacity-70" : ""}`}
              >
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2 mb-1">
                    {!change.reviewed && (
                      <span className="flex h-2 w-2 rounded-full bg-primary ml-0" />
                    )}
                    <Badge
                      variant={
                        change.impact === "high"
                          ? "destructive"
                          : change.impact === "medium"
                            ? "secondary"
                            : "outline"
                      }
                      className="capitalize"
                    >
                      {change.impact} Impact
                    </Badge>
                    <Badge variant="outline" className="capitalize">
                      {change.type}
                    </Badge>
                    {change.reviewed && (
                      <Badge
                        variant="outline"
                        className="text-green-600 border-green-600/30 bg-green-50 dark:bg-green-950/20"
                      >
                        Reviewed
                      </Badge>
                    )}
                  </div>
                  <Link href={`/app/changes/${change.id}`} className="block">
                    <h3 className="text-lg font-semibold hover:underline">
                      {change.title}
                    </h3>
                  </Link>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {change.aiExplanation}
                  </p>
                </div>
                <div className="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end gap-3">
                  <div>
                    <div className="text-sm font-medium">{comp?.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {format(new Date(change.detectedAt), "MMM d, h:mm a")}
                    </div>
                    <a
                      href={change.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs flex items-center gap-1 mt-1 text-primary hover:underline sm:justify-end"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  {!change.reviewed && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-xs"
                      disabled={reviewingId === change.id}
                      onClick={() => handleMarkReviewed(change.id)}
                      title="Mark as reviewed"
                    >
                      <Check className="h-3 w-3" />
                      Mark Reviewed
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {totalItems > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>
              Showing{" "}
              <strong className="text-foreground">{startIndex + 1}</strong> to{" "}
              <strong className="text-foreground">
                {Math.min(startIndex + pageSize, totalItems)}
              </strong>{" "}
              of <strong className="text-foreground">{totalItems}</strong>{" "}
              changes
            </span>
            <div className="flex items-center gap-1.5 ml-4">
              <span>Per page:</span>
              <Select
                value={String(pageSize)}
                onValueChange={(v) => {
                  setPageSize(Number(v));
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-[70px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5</SelectItem>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2.5"
              disabled={effectivePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Previous
            </Button>
            <span className="text-xs font-medium px-2">
              Page {effectivePage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2.5"
              disabled={effectivePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
