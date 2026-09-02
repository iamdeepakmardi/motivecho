"use client";

import { useEffect, useState, useCallback } from "react";
import { PageHeader } from "@/components/dashboard/PageHeader";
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
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Search, RefreshCw, Loader2, Globe, ExternalLink } from "lucide-react";
import Image from "next/image";

interface AdminCompetitorItem {
  id: string;
  orgId: string;
  name: string;
  domain: string;
  logoUrl?: string;
  industry: string;
  monitoringFrequency: string;
  status: string;
  riskScore: number;
  changesCount: number;
  highImpactChangesCount: number;
  lastChangeAt: string;
  createdAt: string;
  pagesCount: number;
  nextScanAt: string | null;
}

export default function AdminCompetitors() {
  const [competitors, setCompetitors] = useState<AdminCompetitorItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const fetchCompetitors = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/competitors");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setCompetitors(json.data);
      }
    } catch {
      toast.error("Failed to load global competitors list.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/competitors");
        const json = await res.json();
        if (!ignore && json.success && Array.isArray(json.data)) {
          setCompetitors(json.data);
        }
      } catch {
        if (!ignore) {
          toast.error("Failed to load global competitors list.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  const handleForceSync = async (comp: AdminCompetitorItem) => {
    setSyncingId(comp.id);
    toast.info(`Initiating live crawl for ${comp.name}...`);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          competitorId: comp.id,
          competitorName: comp.name,
          domain: comp.domain,
          url: `https://${comp.domain}`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Crawl completed for ${comp.name}`, {
          description: data.data?.hasChange
            ? "New content change detected!"
            : "Baseline verified (no changes).",
        });
        fetchCompetitors();
      } else {
        toast.error("Sync failed", { description: data.error });
      }
    } catch {
      toast.error("Network error executing crawl.");
    } finally {
      setSyncingId(null);
    }
  };

  const filtered = competitors.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.domain.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.industry.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Global Competitor Directory"
          description="System-wide view of all tracked domains and their crawler telemetry."
        />
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search domains or companies..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      <div className="border rounded-lg bg-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Domain & Company</TableHead>
                <TableHead>Industry</TableHead>
                <TableHead>Cadence</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Changes</TableHead>
                <TableHead>Risk Score</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center py-12 text-muted-foreground"
                  >
                    No competitors tracked in the system directory matching your
                    filter.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((comp) => (
                  <TableRow key={comp.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <div className="h-7 w-7 rounded bg-muted border flex items-center justify-center overflow-hidden shrink-0">
                          {comp.logoUrl ? (
                            <Image
                              src={comp.logoUrl}
                              alt={comp.name}
                              width={16}
                              height={16}
                              unoptimized
                              className="h-4 w-4 object-contain"
                            />
                          ) : (
                            <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-sm">
                            {comp.name}
                          </div>
                          <div className="text-xs text-muted-foreground font-mono">
                            {comp.domain}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {comp.industry}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs capitalize font-medium">
                      {comp.monitoringFrequency}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          comp.status === "active" ? "default" : "secondary"
                        }
                        className="capitalize text-[10px]"
                      >
                        {comp.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      {comp.changesCount} ({comp.highImpactChangesCount} high)
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          comp.riskScore > 70 ? "destructive" : "outline"
                        }
                        className="text-xs"
                      >
                        {comp.riskScore}/100
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        disabled={syncingId === comp.id}
                        onClick={() => handleForceSync(comp)}
                      >
                        {syncingId === comp.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin mr-1 text-primary" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5 mr-1" />
                        )}
                        Sync
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        onClick={() =>
                          window.open(`https://${comp.domain}`, "_blank")
                        }
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
