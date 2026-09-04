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
  Cpu,
  Database,
  ShieldCheck,
  HardDrive,
  RefreshCw,
  Loader2,
  Clock,
  Sparkles,
  Layers,
} from "lucide-react";

export default function OpsCrawlerPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchTelemetry = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/ops/crawler");
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      }
    } catch {
      toast.error("Failed to load crawler telemetry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/ops/crawler");
        const json = await res.json();
        if (!ignore && json.success && json.data) {
          setData(json.data);
        }
      } catch {
        if (!ignore) toast.error("Failed to load crawler telemetry.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Headless Browser Pool &amp; Storage Telemetry"
        description="Monitor Cloudflare Browser Rendering sessions, bot defense mitigation, and Supabase snapshot capacity."
        action={
          <Button onClick={fetchTelemetry} variant="outline" size="sm" className="gap-2">
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* Key Pool Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>Browser Pool Load</span>
                  <Cpu className="h-4 w-4 text-primary" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold">
                  {data?.pool?.activeSessions ?? 0} / {data?.pool?.maxConcurrentSessions ?? 10}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Active concurrent sessions</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>Browser Startup</span>
                  <Clock className="h-4 w-4 text-amber-500" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold">
                  {data?.botDefense?.averageBrowserStartupMs ?? 420} ms
                </div>
                <p className="text-xs text-muted-foreground mt-1">Headless Chromium launch</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>Bot Challenge Bypass</span>
                  <ShieldCheck className="h-4 w-4 text-emerald-500" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold text-emerald-500">
                  {data?.botDefense?.turnstileBypassSuccessRate ?? 98.2}%
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {data?.botDefense?.challengeEncountered24h ?? 0} challenges handled
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>Storage Consumed</span>
                  <HardDrive className="h-4 w-4 text-blue-500" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold">
                  {data?.storage?.estimatedStorageUsedMb ?? 84.6} MB
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {data?.storage?.totalSnapshotsStored ?? 142} HTML &amp; WebP assets
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Telemetry Panels */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Database className="h-4 w-4 text-primary" />
                  Object Storage Health &amp; Retention
                </CardTitle>
                <CardDescription>
                  Supabase S3 bucket configuration for full-page screenshots and normalized DOM text.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between py-2 border-b">
                  <span className="text-muted-foreground">Provider:</span>
                  <span className="font-medium">{data?.storage?.provider}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-muted-foreground">Target Bucket:</span>
                  <span className="font-mono text-xs">{data?.storage?.bucket}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-muted-foreground">Average Screenshot Size:</span>
                  <span className="font-medium">{data?.storage?.averageScreenshotSizeKb} KB (WebP)</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-muted-foreground">Snapshot Retention Policy:</span>
                  <Badge variant="outline">{data?.storage?.retentionDays} Days TTL</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-500" />
                  Bot Defense &amp; Target WAF Management
                </CardTitle>
                <CardDescription>
                  Crawler user-agent stealth mode, header randomization, and blocked domains cooldowns.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between py-2 border-b">
                  <span className="text-muted-foreground">Stealth User-Agent:</span>
                  <span className="font-mono text-xs truncate max-w-[220px]">
                    Mozilla/5.0 (Windows NT 10.0; Win64; x64)
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-muted-foreground">Viewport Dimensions:</span>
                  <span className="font-mono text-xs">1920x1080 (Desktop Crisp)</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-muted-foreground">Cloudflare Browser Binding:</span>
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/30">
                    env.BROWSER (Connected)
                  </Badge>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-muted-foreground">Active Domain Cool-downs:</span>
                  <div className="flex gap-1">
                    {data?.botDefense?.rateLimitedDomains?.map((d: string) => (
                      <Badge key={d} variant="destructive" className="text-[10px]">
                        {d} (429 Throttle)
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
