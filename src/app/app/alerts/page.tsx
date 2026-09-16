"use client";

import { useState } from "react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAppStore } from "@/lib/mock-data/store";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import {
  Check,
  X,
  Bell,
  ChevronLeft,
  ChevronRight,
  CheckCheck,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function AlertsList() {
  const { alerts, competitors, markAlertRead, dismissAlert } = useAppStore();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const activeAlerts = alerts
    .filter((a) => !a.dismissed)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

  const totalItems = activeAlerts.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const effectivePage = Math.min(currentPage, totalPages);
  const startIndex = (effectivePage - 1) * pageSize;
  const paginatedAlerts = activeAlerts.slice(startIndex, startIndex + pageSize);

  const handleMarkAllRead = async () => {
    activeAlerts.forEach((a) => {
      if (!a.read) markAlertRead(a.id);
    });
    try {
      await fetch("/api/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_all_read" }),
      });
      toast.success("All alerts marked as read");
    } catch {
      toast.error("Failed to mark all alerts as read");
    }
  };

  const handleMarkRead = async (alertId: string) => {
    markAlertRead(alertId);
    try {
      const res = await fetch("/api/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: alertId, action: "read" }),
      });
      if (!res.ok) {
        toast.error("Failed to update alert on server");
      }
    } catch {
      toast.error("Network error while updating alert");
    }
  };

  const handleDismiss = async (alertId: string) => {
    dismissAlert(alertId);
    toast.success("Alert dismissed");
    try {
      const res = await fetch("/api/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: alertId, action: "dismiss" }),
      });
      if (!res.ok) {
        toast.error("Failed to dismiss alert on server");
      }
    } catch {
      toast.error("Network error while dismissing alert");
    }
  };

  if (activeAlerts.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Alerts"
          description="Actionable notifications requiring your attention."
        />
        <div className="text-center py-24 rounded-2xl border border-neutral-200/80 bg-white dark:bg-neutral-900/50 dark:border-neutral-800 shadow-xs">
          <div className="mx-auto h-12 w-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4 text-neutral-400">
            <Bell className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-display font-medium text-neutral-900 dark:text-neutral-100 mb-1">
            You&apos;re all caught up!
          </h2>
          <p className="text-sm text-neutral-500">
            No active alerts at the moment.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alerts"
        description="Actionable notifications requiring your attention."
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={handleMarkAllRead}
            className="rounded-lg border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-900 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800"
          >
            <CheckCheck className="mr-1.5 h-3.5 w-3.5 text-neutral-600 dark:text-neutral-400" />
            Mark All Read
          </Button>
        }
      />

      <div className="space-y-3">
        {paginatedAlerts.map((alert) => {
          const comp = competitors.find((c) => c.id === alert.competitorId);
          return (
            <div
              key={alert.id}
              className={`rounded-2xl border transition-all p-5 shadow-xs hover:shadow-md ${
                !alert.read
                  ? "bg-white border-neutral-300 dark:bg-neutral-900 dark:border-neutral-700 ring-1 ring-neutral-900/5"
                  : "bg-neutral-50/40 border-neutral-200/80 opacity-75 dark:bg-neutral-900/30 dark:border-neutral-800"
              }`}
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!alert.read && (
                      <span className="flex h-2 w-2 rounded-full bg-emerald-500" title="Unread" />
                    )}
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium border ${
                        alert.impact === "high"
                          ? "bg-red-50 text-red-700 border-red-200/80 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800/40"
                          : alert.impact === "medium"
                            ? "bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800/40"
                            : "bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-400 dark:border-neutral-700"
                      }`}
                    >
                      {alert.impact} impact
                    </span>
                    <span className="font-medium text-xs text-neutral-900 dark:text-neutral-100">
                      {comp?.name || "Competitor"}
                    </span>
                    <span className="text-xs font-mono text-neutral-400">
                      • {format(new Date(alert.createdAt), "MMM d, yyyy h:mm a")}
                    </span>
                  </div>
                  <h3 className="font-display font-medium text-base text-neutral-900 dark:text-neutral-100 tracking-tight">
                    {alert.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-lg border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-900 text-xs font-medium dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <Link href={`/app/changes/${alert.changeId}`}>
                      View Details
                    </Link>
                  </Button>
                  {!alert.read && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                      onClick={() => handleMarkRead(alert.id)}
                      title="Mark as read"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                    onClick={() => handleDismiss(alert.id)}
                    title="Dismiss"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {totalItems > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-neutral-200/80 dark:border-neutral-800 text-xs text-neutral-500">
          <div className="flex items-center gap-2">
            <span>
              Showing{" "}
              <strong className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">{startIndex + 1}</strong> to{" "}
              <strong className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                {Math.min(startIndex + pageSize, totalItems)}
              </strong>{" "}
              of <strong className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">{totalItems}</strong>{" "}
              alerts
            </span>
            <div className="flex items-center gap-1.5 ml-4 font-mono">
              <span>Per page:</span>
              <Select
                value={String(pageSize)}
                onValueChange={(v) => {
                  setPageSize(Number(v));
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-[70px] text-xs rounded-lg border-neutral-200 dark:border-neutral-800">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-neutral-200 dark:border-neutral-800">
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
              className="h-8 px-3 rounded-lg border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50 text-xs dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-200"
              disabled={effectivePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5 mr-1" />
              Previous
            </Button>
            <span className="text-xs font-mono px-2 text-neutral-600 dark:text-neutral-400">
              Page {effectivePage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-3 rounded-lg border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50 text-xs dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-200"
              disabled={effectivePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
