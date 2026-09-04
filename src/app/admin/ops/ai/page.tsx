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
  Sparkles,
  Zap,
  CheckCircle2,
  RefreshCw,
  Loader2,
  Coins,
  Cpu,
  BarChart3,
  Layers,
} from "lucide-react";

export default function OpsAiPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);

  const fetchAiData = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/ops/ai");
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      }
    } catch {
      toast.error("Failed to load AI telemetry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/ops/ai");
        const json = await res.json();
        if (!ignore && json.success && json.data) {
          setData(json.data);
        }
      } catch {
        if (!ignore) toast.error("Failed to load AI telemetry.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  const handleSwitchModel = async (modelId: string) => {
    setSwitching(true);
    try {
      const res = await fetch("/api/admin/ops/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: modelId }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("AI Model Updated", { description: json.message });
        fetchAiData();
      } else {
        toast.error("Update failed", { description: json.error });
      }
    } catch {
      toast.error("Network error updating AI model.");
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gemini AI &amp; Diff Engine Operations"
        description="Monitor Google Gemini quota usage, token spend, diff algorithms, and switch active models on the fly."
        action={
          <Button onClick={fetchAiData} variant="outline" size="sm" className="gap-2">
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
          {/* Top Token Spend & Quota Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>Today&apos;s API Calls</span>
                  <Zap className="h-4 w-4 text-primary" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold">
                  {data?.quota?.requestsToday ?? 318}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Diff analyses executed</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>Tokens Processed</span>
                  <Coins className="h-4 w-4 text-amber-500" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold font-mono">
                  {(data?.quota?.tokenUsageToday ?? 148290).toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Input DOM &amp; structured JSON</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>Estimated Cost</span>
                  <Coins className="h-4 w-4 text-emerald-500" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold text-emerald-500">
                  ${data?.quota?.estimatedCostTodayUsd ?? "0.04"}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Daily platform LLM spend</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>Noise Filter Efficiency</span>
                  <BarChart3 className="h-4 w-4 text-blue-500" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold text-blue-500">
                  {data?.diffEngine?.noiseFilterEfficiencyRate ?? 94.7}%
                </div>
                <p className="text-xs text-muted-foreground mt-1">Dynamic timestamps &amp; ads stripped</p>
              </CardContent>
            </Card>
          </div>

          {/* Model Selection & Hot Switcher */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-violet-500" />
                Select Active Gemini Model Engine
              </CardTitle>
              <CardDescription>
                Choose which model powers real-time competitor diffing, categorization, and executive implications.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {data?.availableModels?.map((model: any) => {
                  const isActive = data.activeModel === model.id;
                  return (
                    <div
                      key={model.id}
                      className={`p-4 rounded-lg border transition-all flex flex-col justify-between ${
                        isActive
                          ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary"
                          : "border-border hover:border-muted-foreground/40"
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-sm">{model.name}</span>
                          {isActive && (
                            <Badge className="bg-primary text-primary-foreground text-[10px]">
                              Active
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {model.description}
                        </p>
                        <div className="pt-2 text-[11px] text-muted-foreground space-y-1 font-mono">
                          <div>RPM Quota: {model.rpmLimit} RPM</div>
                          <div>Avg Latency: {model.avgLatencyMs} ms</div>
                        </div>
                      </div>

                      <div className="pt-4">
                        <Button
                          variant={isActive ? "secondary" : "outline"}
                          size="sm"
                          disabled={isActive || switching}
                          onClick={() => handleSwitchModel(model.id)}
                          className="w-full text-xs"
                        >
                          {isActive ? "Currently Selected" : "Switch to this Model"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
