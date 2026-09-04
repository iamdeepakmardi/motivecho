"use client";

import { useEffect, useState, useCallback } from "react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  AlertOctagon,
  RefreshCw,
  RotateCcw,
  CheckCircle2,
  Loader2,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";

export default function OpsScansPage() {
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const fetchScans = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/ops/scans");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setScans(json.data);
      }
    } catch {
      toast.error("Failed to load failed scans.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/ops/scans");
        const json = await res.json();
        if (!ignore && json.success && Array.isArray(json.data)) {
          setScans(json.data);
        }
      } catch {
        if (!ignore) toast.error("Failed to load failed scans.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  const handleRetryScan = async (scan: any) => {
    setRetryingId(scan.id);
    toast("Live crawl retry dispatched", {
      description: `Testing Chromium capture on ${scan.url}...`,
    });
    try {
      const res = await fetch("/api/admin/ops/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "retry",
          competitorId: scan.competitorId,
          url: scan.url,
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Retry Crawl Completed", {
          description: `Captured ${json.data?.sha256Hash?.substring(0, 8)}... (${json.data?.durationMs}ms)`,
        });
        fetchScans();
      } else {
        toast.error("Retry failed", { description: json.error });
      }
    } catch {
      toast.error("Network error triggering retry.");
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Failed Scans &amp; Challenge Triage"
        description="Granular inspector for crawler errors, Cloudflare Turnstile blocks, and 1-click manual retry."
        action={
          <Button onClick={fetchScans} variant="outline" size="sm" className="gap-2">
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertOctagon className="h-5 w-5 text-destructive" />
              Active Crawler Error Stream ({scans.length})
            </CardTitle>
            <CardDescription>
              Detailed logs of pages that failed during recent scheduled or on-demand crawls.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {scans.length === 0 ? (
              <div className="text-center py-12 text-sm text-muted-foreground flex flex-col items-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-500 mb-2" />
                <span>Zero crawler failures recorded in the active window.</span>
              </div>
            ) : (
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Competitor / Entity</TableHead>
                      <TableHead>Target URL</TableHead>
                      <TableHead>HTTP / Error</TableHead>
                      <TableHead>Diagnostic Detail</TableHead>
                      <TableHead>Timestamp</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {scans.map((scan) => (
                      <TableRow key={scan.id}>
                        <TableCell className="font-semibold text-xs">
                          {scan.competitorName || scan.competitorId}
                        </TableCell>
                        <TableCell className="font-mono text-xs max-w-[200px] truncate">
                          <a
                            href={scan.url}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:underline flex items-center gap-1"
                          >
                            {scan.url} <ExternalLink className="h-3 w-3 inline shrink-0" />
                          </a>
                        </TableCell>
                        <TableCell>
                          <Badge variant="destructive" className="font-mono text-[10px]">
                            {scan.httpStatus || 500}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[280px]">
                          <span className="line-clamp-2 text-destructive font-mono text-[11px]">
                            {scan.errorMessage || "Unknown crawler error"}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {new Date(scan.startedAt).toLocaleTimeString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleRetryScan(scan)}
                            disabled={retryingId === scan.id}
                            className="h-7 text-xs gap-1.5"
                          >
                            <RotateCcw
                              className={`h-3 w-3 ${retryingId === scan.id ? "animate-spin" : ""}`}
                            />
                            Force Rerun
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
