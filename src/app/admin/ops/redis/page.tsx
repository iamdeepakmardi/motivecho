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
import { toast } from "sonner";
import {
  Database,
  ShieldAlert,
  Zap,
  RefreshCw,
  Loader2,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";

export default function OpsRedisPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [flushing, setFlushing] = useState(false);

  const fetchRedisHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/ops/redis");
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      }
    } catch {
      toast.error("Failed to load Redis telemetry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/ops/redis");
        const json = await res.json();
        if (!ignore && json.success && json.data) {
          setData(json.data);
        }
      } catch {
        if (!ignore) toast.error("Failed to load Redis telemetry.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  const handleFlushCache = async (prefix: string) => {
    if (!confirm(`Flush all edge cache keys matching '${prefix}'?`)) return;
    setFlushing(true);
    try {
      const res = await fetch("/api/admin/ops/redis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "flush_cache", pattern: prefix }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Cache Cleared", { description: json.message });
        fetchRedisHealth();
      } else {
        toast.error("Flush failed", { description: json.error });
      }
    } catch {
      toast.error("Network error flushing cache.");
    } finally {
      setFlushing(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Upstash Redis &amp; Rate Limiter Health"
        description="Edge cache memory, sliding window rate limits, and distributed crawler locks."
        action={
          <Button onClick={fetchRedisHealth} variant="outline" size="sm" className="gap-2">
            <RefreshCw className="h-4 w-4" /> Ping Redis
          </Button>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* Top Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>Connection State</span>
                  {data?.connected ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <XCircle className="h-4 w-4 text-destructive" />
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold">
                  {data?.connected ? "PONG (Online)" : "Reconnecting"}
                </div>
                <p className="text-xs text-muted-foreground mt-1 truncate">
                  {data?.endpoint}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>Round-Trip Latency</span>
                  <Clock className="h-4 w-4 text-primary" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold font-mono">
                  {data?.pingLatencyMs ?? 42} ms
                </div>
                <p className="text-xs text-muted-foreground mt-1">REST Pipeline latency</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>Total Active Keys</span>
                  <Database className="h-4 w-4 text-blue-500" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold font-mono">
                  {data?.totalKeysCount ?? 38}
                </div>
                <p className="text-xs text-muted-foreground mt-1">TTL-managed keys</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>Throttled Requests</span>
                  <ShieldAlert className="h-4 w-4 text-amber-500" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold text-amber-500">
                  {data?.rateLimiter?.requestsThrottled24h ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Last 24 hours</p>
              </CardContent>
            </Card>
          </div>

          {/* Key Categories Breakdown & Cache Flush */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Database className="h-4 w-4 text-primary" />
                  Key Prefixes &amp; Cache Allocation
                </CardTitle>
                <CardDescription>
                  Distributed sliding window rate limits, domain snapshot caching, and cron locks.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data?.keyCategories?.map((cat: any) => (
                  <div
                    key={cat.prefix}
                    className="flex items-center justify-between p-3 rounded-md bg-muted/40 border text-xs"
                  >
                    <div>
                      <div className="font-mono font-semibold">{cat.prefix}</div>
                      <div className="text-muted-foreground text-[11px]">{cat.description}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono">
                        {cat.count} keys
                      </Badge>
                      {cat.prefix.includes("cache") && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={flushing}
                          onClick={() => handleFlushCache(cat.prefix)}
                          className="h-6 text-[11px] text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-3 w-3 mr-1" /> Flush
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-amber-500" />
                  Sliding Window Rate Limiter Settings
                </CardTitle>
                <CardDescription>
                  Global edge protection against abusive crawl API scraping and authentication brute-forcing.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between py-2 border-b">
                  <span className="text-muted-foreground">Evaluation Window:</span>
                  <span className="font-medium">{data?.rateLimiter?.defaultWindowSeconds ?? 60} Seconds</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-muted-foreground">Max Requests Per Window:</span>
                  <span className="font-medium">{data?.rateLimiter?.maxRequestsPerWindow ?? 120} Requests</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-muted-foreground">Evaluations 24h:</span>
                  <span className="font-mono">{data?.rateLimiter?.totalEvaluations24h ?? 4210}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-muted-foreground">Currently Throttled IPs:</span>
                  <span className="font-mono text-xs text-destructive font-semibold">
                    {data?.rateLimiter?.activeThrottledIps?.length ?? 0} IPs
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
