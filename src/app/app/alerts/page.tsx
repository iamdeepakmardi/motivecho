"use client";

import { useEffect, useState } from "react";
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
  const { alerts, competitors, markAlertRead, dismissAlert, syncFromBackend } =
    useAppStore();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    void syncFromBackend();
  }, [syncFromBackend]);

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
        <div className="text-center py-24 border rounded-lg bg-card">
          <Bell className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
          <h2 className="text-xl font-semibold mb-2">
            You&apos;re all caught up!
          </h2>
          <p className="text-muted-foreground">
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
          <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
            <CheckCheck className="mr-1.5 h-4 w-4" />
            Mark All Read
          </Button>
        }
      />

      <div className="space-y-3">
        {paginatedAlerts.map((alert) => {
          const comp = competitors.find((c) => c.id === alert.competitorId);
          return (
            <Card
              key={alert.id}
              className={`transition-all ${
                !alert.read ? "border-l-4 border-l-primary" : "opacity-75"
              }`}
            >
              <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        alert.impact === "high" ? "destructive" : "secondary"
                      }
                      className="capitalize"
                    >
                      {alert.impact} Impact
                    </Badge>
                    <span className="font-medium text-sm text-foreground">
                      {comp?.name || "Competitor"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      •{" "}
                      {format(new Date(alert.createdAt), "MMM d, yyyy h:mm a")}
                    </span>
                  </div>
                  <h3 className="font-semibold text-lg">{alert.title}</h3>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/app/changes/${alert.changeId}`}>
                      View Details
                    </Link>
                  </Button>
                  {!alert.read && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleMarkRead(alert.id)}
                      title="Mark as read"
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDismiss(alert.id)}
                    title="Dismiss"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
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
              alerts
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
