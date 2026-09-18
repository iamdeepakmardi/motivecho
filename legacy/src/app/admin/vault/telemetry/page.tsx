"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Activity,
  Cpu,
  Inbox,
  RefreshCw,
  Loader2,
  Zap,
  Calendar,
  Globe,
  Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow, format } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface TelemetryData {
  workerUrl: string;
  queueName: string;
  cronSchedule: string;
  workerStatus: "active" | "degraded" | "unknown";
  queueStatus: "healthy" | "degraded" | "unknown";
  crawlLogs: Array<{
    domain: string;
    lastScannedAt: string | null;
    status: "success" | "pending" | "failed";
    totalChanges: number;
  }>;
  stats: {
    totalDomains: number;
    freshDomains: number;
    staleDomains: number;
    crawlSuccessRate: number;
  };
}

function StatusBadge({
  status,
}: {
  status:
    | "active"
    | "degraded"
    | "unknown"
    | "healthy"
    | "success"
    | "pending"
    | "failed";
}) {
  const config = {
    active: {
      label: "Active",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      dot: "bg-emerald-500",
    },
    healthy: {
      label: "Healthy",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      dot: "bg-emerald-500",
    },
    success: {
      label: "Success",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      dot: "bg-emerald-500",
    },
    pending: {
      label: "Pending",
      className: "bg-blue-50 text-blue-700 border-blue-200",
      dot: "bg-blue-500",
    },
    degraded: {
      label: "Degraded",
      className: "bg-amber-50 text-amber-700 border-amber-200",
      dot: "bg-amber-500",
    },
    failed: {
      label: "Failed",
      className: "bg-red-50 text-red-700 border-red-200",
      dot: "bg-red-500",
    },
    unknown: {
      label: "Unknown",
      className: "bg-neutral-100 text-neutral-600 border-neutral-200",
      dot: "bg-neutral-400",
    },
  };
  const cfg = config[status] || config.unknown;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border",
        cfg.className,
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          cfg.dot,
          status === "active" || status === "healthy" ? "animate-pulse" : "",
        )}
      />
      {cfg.label}
    </span>
  );
}

export default function AdminCrawlerTelemetryPage() {
  const [data, setData] = useState<TelemetryData | null>(null);
  const [nowMs] = useState<number>(() => new Date().valueOf());
  const [isLoading, setIsLoading] = useState(true);
  const [isTriggering, setIsTriggering] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchTelemetry = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    try {
      const res = await fetch("/api/admin/vault/telemetry");
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      }
    } catch (err) {
      console.warn("Failed to fetch telemetry:", err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/vault/telemetry");
        const json = await res.json();
        if (!ignore && json.success && json.data) {
          setData(json.data);
        }
      } catch (err) {
        console.warn("Failed to fetch telemetry:", err);
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  const handleManualTrigger = async () => {
    setIsTriggering(true);
    toast.info("Triggering manual crawl run...", {
      description: "Dispatching jobs to the Cloudflare Queue.",
    });
    try {
      const res = await fetch("/api/admin/vault/telemetry", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        toast.success("Crawl triggered successfully!", {
          description: data.message || "Jobs dispatched to crawl-jobs-queue.",
        });
        setTimeout(() => fetchTelemetry(true), 2000);
      } else {
        toast.error("Failed to trigger crawl", { description: data.error });
      }
    } catch {
      toast.error("Network error — could not reach crawler worker");
    } finally {
      setIsTriggering(false);
    }
  };

  const crawlLogs = data?.crawlLogs || [];
  const stats = data?.stats || {
    totalDomains: 0,
    freshDomains: 0,
    staleDomains: 0,
    crawlSuccessRate: 100,
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-[11px] font-mono font-semibold text-neutral-700 mb-2 shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            CRAWLER RUNNER: ACTIVE
          </div>
          <h1 className="text-2xl font-display font-medium tracking-tight text-neutral-900">
            Crawler Telemetry
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Unified health deck for the Cloudflare Worker, Queue, and crawl
            statistics.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => fetchTelemetry(true)}
            disabled={isRefreshing || isLoading}
          >
            {isRefreshing ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            Refresh
          </Button>
          <Button
            size="sm"
            className="h-8 gap-1.5 text-xs bg-black hover:bg-neutral-800 text-white shadow-sm"
            onClick={handleManualTrigger}
            disabled={isTriggering}
          >
            {isTriggering ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Play className="h-3 w-3" />
            )}
            Manual Trigger
          </Button>
        </div>
      </div>

      {/* Health Cards — top row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Worker Status */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white shadow-sm">
                <Cpu className="h-4 w-4" />
              </div>
              <span className="text-xs font-semibold text-neutral-700">
                CF Worker
              </span>
            </div>
            <StatusBadge
              status={isLoading ? "unknown" : data?.workerStatus || "unknown"}
            />
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-mono text-neutral-400 uppercase">
              Endpoint
            </div>
            <div className="text-[11px] font-mono text-neutral-700 break-all leading-relaxed">
              {data?.workerUrl || "motivecho-crawler.deepakmardi22.workers.dev"}
            </div>
          </div>
        </div>

        {/* Queue Status */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white shadow-sm">
                <Inbox className="h-4 w-4" />
              </div>
              <span className="text-xs font-semibold text-neutral-700">
                CF Queue
              </span>
            </div>
            <StatusBadge
              status={isLoading ? "unknown" : data?.queueStatus || "unknown"}
            />
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-mono text-neutral-400 uppercase">
              Queue Name
            </div>
            <div className="text-[11px] font-mono text-neutral-700">
              {data?.queueName || "crawl-jobs-queue"}
            </div>
          </div>
        </div>

        {/* Cron Schedule */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white shadow-sm">
                <Calendar className="h-4 w-4" />
              </div>
              <span className="text-xs font-semibold text-neutral-700">
                Cron Schedule
              </span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200">
              Hourly
            </span>
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-mono text-neutral-400 uppercase">
              Expression
            </div>
            <div className="text-[13px] font-mono text-neutral-900 font-bold tracking-wider">
              {data?.cronSchedule || "0 * * * *"}
            </div>
            <div className="text-[10px] font-mono text-neutral-500">
              Runs every hour, every day
            </div>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          {
            label: "Total Domains",
            value: isLoading ? "—" : stats.totalDomains,
            accent: "text-neutral-900",
          },
          {
            label: "Fresh (< 2h)",
            value: isLoading ? "—" : stats.freshDomains,
            accent: "text-emerald-600",
          },
          {
            label: "Stale (> 4h)",
            value: isLoading ? "—" : stats.staleDomains,
            accent: "text-amber-600",
          },
          {
            label: "Success Rate",
            value: isLoading ? "—" : `${stats.crawlSuccessRate}%`,
            accent:
              stats.crawlSuccessRate >= 90
                ? "text-emerald-600"
                : "text-amber-600",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-xs"
          >
            <div className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider mb-1">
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

      {/* Crawl Log Table */}
      <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-neutral-600" />
              <span className="text-sm font-semibold text-neutral-900">
                Recent Crawl Log
              </span>
            </div>
            <p className="text-xs text-neutral-500 mt-0.5">
              Per-domain crawl timestamps and status
            </p>
          </div>
          <div className="text-[10px] font-mono text-neutral-400 uppercase tracking-wider">
            {crawlLogs.length} domain{crawlLogs.length !== 1 ? "s" : ""}
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16 gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            <span className="text-xs font-mono text-muted-foreground">
              Loading crawl logs...
            </span>
          </div>
        ) : crawlLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2">
            <Zap className="h-6 w-6 text-muted-foreground opacity-30" />
            <p className="text-xs text-muted-foreground font-mono">
              No crawl logs found
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-neutral-50/70 text-[11px]">
                <TableHead className="font-mono uppercase tracking-wider text-neutral-500">
                  Domain
                </TableHead>
                <TableHead className="font-mono uppercase tracking-wider text-neutral-500">
                  Status
                </TableHead>
                <TableHead className="font-mono uppercase tracking-wider text-neutral-500">
                  Last Crawled
                </TableHead>
                <TableHead className="font-mono uppercase tracking-wider text-neutral-500">
                  Changes Vault
                </TableHead>
                <TableHead className="font-mono uppercase tracking-wider text-neutral-500">
                  Freshness
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {crawlLogs.map((log) => {
                const lastScan = log.lastScannedAt
                  ? new Date(log.lastScannedAt)
                  : null;
                const hoursSince = lastScan
                  ? (nowMs - lastScan.getTime()) / 1000 / 3600
                  : null;
                const freshness =
                  hoursSince === null
                    ? "pending"
                    : hoursSince < 2
                      ? "fresh"
                      : hoursSince < 4
                        ? "moderate"
                        : "stale";

                return (
                  <TableRow
                    key={log.domain}
                    className="hover:bg-neutral-50/60 text-xs"
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded bg-neutral-100 border flex items-center justify-center">
                          <Globe className="h-3 w-3 text-muted-foreground" />
                        </div>
                        <span className="font-mono font-medium text-neutral-800">
                          {log.domain}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={log.status} />
                    </TableCell>
                    <TableCell className="font-mono text-neutral-600">
                      {lastScan ? (
                        <div>
                          <div>
                            {formatDistanceToNow(lastScan, { addSuffix: true })}
                          </div>
                          <div className="text-[10px] text-neutral-400">
                            {format(lastScan, "MMM d, HH:mm")}
                          </div>
                        </div>
                      ) : (
                        <span className="text-neutral-400">Pending</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="font-mono font-semibold text-neutral-800">
                        {log.totalChanges}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          "text-[10px] font-mono font-semibold uppercase",
                          freshness === "fresh"
                            ? "text-emerald-600"
                            : freshness === "moderate"
                              ? "text-blue-600"
                              : freshness === "stale"
                                ? "text-amber-600"
                                : "text-neutral-400",
                        )}
                      >
                        {freshness === "fresh"
                          ? "● Fresh"
                          : freshness === "moderate"
                            ? "◐ Moderate"
                            : freshness === "stale"
                              ? "○ Stale"
                              : "— Pending"}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
