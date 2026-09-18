"use client";

import { useState, useEffect } from "react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAppStore } from "@/lib/mock-data/store";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Play, Pause, RefreshCw, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

interface TelemetryData {
  status: "healthy" | "degraded" | "offline";
  service: string;
  cronSchedule: string;
  queuesActive: boolean;
  activeRunners: number;
  totalMonitored: number;
  lastCrawlAt: string | null;
  workerHealthTimestamp: string | null;
}

export default function Monitoring() {
  const { monitoringJobs, competitors, toggleMonitoringStatus, addChange } =
    useAppStore();
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryData | null>(null);

  useEffect(() => {
    let active = true;
    async function fetchTelemetry() {
      try {
        const res = await fetch("/api/monitoring");
        const json = await res.json();
        if (active && json.success && json.telemetry) {
          setTelemetry(json.telemetry);
        }
      } catch {
        // Fall back to client state
      }
    }
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const handleToggleMonitoring = async (competitorId: string) => {
    setTogglingId(competitorId);
    try {
      const res = await fetch(`/api/competitors/${competitorId}`, {
        method: "PATCH",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || "Failed to update monitoring status");
        return;
      }
      toggleMonitoringStatus(competitorId);
      const comp = competitors.find((c) => c.id === competitorId);
      const nextStatus = comp?.status === "active" ? "paused" : "active";
      toast.success(
        nextStatus === "active"
          ? `Monitoring resumed for ${comp?.name || "competitor"}`
          : `Monitoring paused for ${comp?.name || "competitor"}`,
      );
    } catch {
      toast.error("Network error while updating monitoring status.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleForceScan = async (competitorId: string) => {
    setScanningId(competitorId);
    const comp = competitors.find((c) => c.id === competitorId);
    toast("Live scan initiated", {
      description: `Cloudflare crawler & AI diff pipeline dispatched for ${comp?.domain || "target"}...`,
    });

    try {
      const res = await fetch(`/api/competitors/${competitorId}/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          competitorId,
          competitorName: comp?.name || "Competitor",
          domain: comp?.domain || "example.com",
          url: comp?.domain ? `https://${comp.domain}` : undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        toast.error(
          data.code === "PRO_TIER_REQUIRED"
            ? "Radar Pro Feature"
            : "Scan Failed",
          {
            description:
              data.error || "An error occurred during the live crawl.",
          },
        );
        return;
      }

      if (data.data?.change) {
        addChange(data.data.change);
        toast.success("Scan & Analysis Complete", {
          description: `Detected: ${data.data.change.title} (${data.data.durationMs}ms)`,
        });
      } else {
        toast.info("Scan Complete", {
          description: "No new meaningful changes detected.",
        });
      }
    } catch (err) {
      toast.error("Scan Failed", {
        description: "An error occurred during the live crawl.",
      });
    } finally {
      setScanningId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monitoring Jobs"
        description="Check the status and health of the automated crawlers tracking your competitors."
      />

      {/* Edge Crawler Telemetry Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-neutral-200/80 bg-white shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800">
        <div className="flex items-center gap-3">
          <span className="relative flex h-2.5 w-2.5">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                telemetry?.status === "offline"
                  ? "bg-rose-400"
                  : telemetry?.status === "degraded"
                    ? "bg-amber-400"
                    : "bg-emerald-400"
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                telemetry?.status === "offline"
                  ? "bg-rose-500"
                  : telemetry?.status === "degraded"
                    ? "bg-amber-500"
                    : "bg-emerald-500"
              }`}
            />
          </span>
          <div>
            <div className="text-xs font-mono font-medium text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <span>Cloudflare Crawler Network:</span>
              <span
                className={
                  telemetry?.status === "offline"
                    ? "text-rose-600 dark:text-rose-400"
                    : telemetry?.status === "degraded"
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-emerald-600 dark:text-emerald-400"
                }
              >
                {telemetry?.status
                  ? telemetry.status.charAt(0).toUpperCase() +
                    telemetry.status.slice(1)
                  : "Healthy"}
              </span>
            </div>
            <div className="text-xs text-neutral-500">
              motivecho-crawler · Cron: Hourly (`0 * * * *`) · Queues: Active
              {telemetry?.lastCrawlAt && (
                <>
                  {" "}
                  · Latest scan:{" "}
                  {format(new Date(telemetry.lastCrawlAt), "MMM d, HH:mm")}
                </>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono text-neutral-600 dark:text-neutral-400">
          <div>
            Active Runners:{" "}
            <span className="font-semibold text-neutral-900 dark:text-neutral-100">
              {telemetry
                ? telemetry.activeRunners
                : monitoringJobs.filter((j) => j.status === "active").length}
            </span>
          </div>
          <div>
            Total Monitored:{" "}
            <span className="font-semibold text-neutral-900 dark:text-neutral-100">
              {telemetry ? telemetry.totalMonitored : monitoringJobs.length}
            </span>
          </div>
        </div>
      </div>

      <div className="border border-neutral-200/80 rounded-2xl bg-white shadow-xs overflow-hidden dark:bg-neutral-900/50 dark:border-neutral-800">
        <Table>
          <TableHeader>
            <TableRow className="border-b border-neutral-200/80 bg-neutral-50/50 dark:bg-neutral-900/80 dark:border-neutral-800">
              <TableHead className="text-xs font-mono text-neutral-600 dark:text-neutral-400">Target</TableHead>
              <TableHead className="text-xs font-mono text-neutral-600 dark:text-neutral-400">Status</TableHead>
              <TableHead className="text-xs font-mono text-neutral-600 dark:text-neutral-400">Frequency</TableHead>
              <TableHead className="text-xs font-mono text-neutral-600 dark:text-neutral-400">Pages</TableHead>
              <TableHead className="text-xs font-mono text-neutral-600 dark:text-neutral-400">Last Scan</TableHead>
              <TableHead className="text-xs font-mono text-neutral-600 dark:text-neutral-400">Next Scan</TableHead>
              <TableHead className="text-right text-xs font-mono text-neutral-600 dark:text-neutral-400">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {monitoringJobs.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center py-16 text-neutral-500 text-sm"
                >
                  No monitoring jobs active. Add a competitor to start crawler schedules.
                </TableCell>
              </TableRow>
            ) : (
              monitoringJobs.map((job) => {
                const comp = competitors.find((c) => c.id === job.competitorId);
                if (!comp) return null;

                return (
                  <TableRow key={job.id} className="border-b border-neutral-100 dark:border-neutral-800/60 hover:bg-neutral-50/60 dark:hover:bg-neutral-900/60 transition-colors">
                    <TableCell>
                      <div className="font-medium text-neutral-900 dark:text-neutral-100">{comp.name}</div>
                      <div className="text-xs font-mono text-neutral-500">
                        {comp.domain}
                      </div>
                    </TableCell>
                    <TableCell>
                      {job.status === "active" ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/40">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          active
                        </span>
                      ) : job.status === "paused" ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-neutral-100 text-neutral-600 border border-neutral-200 dark:bg-neutral-800 dark:text-neutral-400 dark:border-neutral-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-neutral-400" />
                          paused
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-red-50 text-red-700 border border-red-200/80 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800/40">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                          failed
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-mono text-neutral-700 dark:text-neutral-300 capitalize">
                      {comp.monitoringFrequency}
                    </TableCell>
                    <TableCell className="text-xs font-mono text-neutral-700 dark:text-neutral-300">
                      {job.pagesMonitored}
                    </TableCell>
                    <TableCell className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
                      {format(new Date(job.lastScanAt), "MMM d, h:mm a")}
                    </TableCell>
                    <TableCell className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
                      {job.status === "active"
                        ? format(new Date(job.nextScanAt), "MMM d, h:mm a")
                        : "-"}
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-lg text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800"
                        onClick={() => handleForceScan(comp.id)}
                        title="Force Scan Now"
                        disabled={
                          job.status !== "active" || scanningId === comp.id
                        }
                      >
                        {scanningId === comp.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-900 dark:text-neutral-100" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-lg text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800"
                        onClick={() => handleToggleMonitoring(comp.id)}
                        disabled={togglingId === comp.id}
                        title={job.status === "active" ? "Pause" : "Resume"}
                      >
                        {togglingId === comp.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-900 dark:text-neutral-100" />
                        ) : job.status === "active" ? (
                          <Pause className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
