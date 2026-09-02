"use client";

import { useState } from "react";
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

export default function Monitoring() {
  const { monitoringJobs, competitors, toggleMonitoringStatus, addChange } =
    useAppStore();
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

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

      if (data.success && data.data?.change) {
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

      <div className="border rounded-lg bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Target</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Frequency</TableHead>
              <TableHead>Pages Monitored</TableHead>
              <TableHead>Last Scan</TableHead>
              <TableHead>Next Scan</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {monitoringJobs.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center py-12 text-muted-foreground"
                >
                  No monitoring jobs active. Add a competitor to start crawler
                  schedules.
                </TableCell>
              </TableRow>
            ) : (
              monitoringJobs.map((job) => {
                const comp = competitors.find((c) => c.id === job.competitorId);
                if (!comp) return null;

                return (
                  <TableRow key={job.id}>
                    <TableCell>
                      <div className="font-medium">{comp.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {comp.domain}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          job.status === "active"
                            ? "default"
                            : job.status === "paused"
                              ? "secondary"
                              : "destructive"
                        }
                        className="capitalize"
                      >
                        {job.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="capitalize">
                      {comp.monitoringFrequency}
                    </TableCell>
                    <TableCell>{job.pagesMonitored}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(job.lastScanAt), "MMM d, h:mm a")}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {job.status === "active"
                        ? format(new Date(job.nextScanAt), "MMM d, h:mm a")
                        : "-"}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleForceScan(comp.id)}
                        title="Force Scan Now"
                        disabled={
                          job.status !== "active" || scanningId === comp.id
                        }
                      >
                        {scanningId === comp.id ? (
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        ) : (
                          <RefreshCw className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleToggleMonitoring(comp.id)}
                        disabled={togglingId === comp.id}
                        title={job.status === "active" ? "Pause" : "Resume"}
                      >
                        {togglingId === comp.id ? (
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        ) : job.status === "active" ? (
                          <Pause className="h-4 w-4" />
                        ) : (
                          <Play className="h-4 w-4" />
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
