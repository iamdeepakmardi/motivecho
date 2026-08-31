"use client";

import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAppStore } from "@/lib/mock-data/store";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Play, Pause, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export default function Monitoring() {
  const { monitoringJobs, competitors, toggleMonitoringStatus } = useAppStore();

  const handleForceScan = (id: string) => {
    toast("Scan triggered", { description: "The crawler has been queued for an immediate scan." });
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
            {monitoringJobs.map(job => {
              const comp = competitors.find(c => c.id === job.competitorId);
              if (!comp) return null;
              
              return (
                <TableRow key={job.id}>
                  <TableCell>
                    <div className="font-medium">{comp.name}</div>
                    <div className="text-xs text-muted-foreground">{comp.domain}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={job.status === "active" ? "default" : job.status === "paused" ? "secondary" : "destructive"} className="capitalize">
                      {job.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="capitalize">{comp.monitoringFrequency}</TableCell>
                  <TableCell>{job.pagesMonitored}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{format(new Date(job.lastScanAt), "MMM d, h:mm a")}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {job.status === "active" ? format(new Date(job.nextScanAt), "MMM d, h:mm a") : "-"}
                  </TableCell>
                  <TableCell className="text-right space-x-2">
                    <Button variant="ghost" size="icon" onClick={() => handleForceScan(job.id)} title="Force Scan Now" disabled={job.status !== "active"}>
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => toggleMonitoringStatus(comp.id)} title={job.status === "active" ? "Pause" : "Resume"}>
                      {job.status === "active" ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
