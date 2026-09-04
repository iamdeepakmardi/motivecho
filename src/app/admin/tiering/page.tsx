"use client";

import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Layers,
  Sparkles,
  Save,
  CheckCircle2,
  Clock,
  Cpu,
  FileText,
  Webhook,
  Loader2,
  RefreshCw,
  Sliders,
} from "lucide-react";
import { PlanTierConfig } from "@/app/api/admin/tiering/route";

export default function AdminTieringPage() {
  const [tiers, setTiers] = useState<Record<string, PlanTierConfig> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchTiers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/tiering");
      const json = await res.json();
      if (json.success && json.data) {
        setTiers(json.data);
      }
    } catch {
      toast.error("Failed to load tier configurations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/tiering");
        const json = await res.json();
        if (!ignore && json.success && json.data) {
          setTiers(json.data);
        }
      } catch {
        if (!ignore) toast.error("Failed to load tier configurations");
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  const handleUpdateField = (tierKey: string, field: keyof PlanTierConfig, value: any) => {
    if (!tiers) return;
    setTiers({
      ...tiers,
      [tierKey]: {
        ...tiers[tierKey],
        [field]: value,
      },
    });
  };

  const handleToggleFrequency = (tierKey: string, freq: string) => {
    if (!tiers) return;
    const current = tiers[tierKey].allowedCrawlFrequencies || [];
    const updated = current.includes(freq)
      ? current.filter((f) => f !== freq)
      : [...current, freq];
    handleUpdateField(tierKey, "allowedCrawlFrequencies", updated);
  };

  const handleSaveTiers = async () => {
    if (!tiers) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/tiering", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tiers }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Plan Tier Matrix Saved", {
          description: "Quotas and feature gating propagated platform-wide.",
        });
      } else {
        toast.error(json.error || "Failed to save tiers");
      }
    } catch {
      toast.error("Network error while saving tier rules");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !tiers) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Global Pricing &amp; Feature Tiering"
        description="Micro-manage competitor limits, crawl frequency thresholds, and AI reasoning depths per plan."
        action={
          <div className="flex gap-2">
            <Button onClick={fetchTiers} variant="outline" size="sm" className="gap-2">
              <RefreshCw className="h-4 w-4" /> Reset
            </Button>
            <Button onClick={handleSaveTiers} disabled={saving} size="sm" className="gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Tier Rules
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {Object.entries(tiers).map(([key, tier]) => (
          <Card key={key} className="border flex flex-col justify-between">
            <div>
              <CardHeader className="border-b pb-4">
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-lg">{tier.name}</CardTitle>
                    <CardDescription className="text-xs">
                      {key === "starter"
                        ? "Individual & trial monitoring"
                        : key === "pro"
                          ? "Professional intelligence"
                          : "High-volume enterprise & API"}
                    </CardDescription>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      key === "enterprise"
                        ? "bg-purple-500/10 text-purple-400 border-purple-500/30"
                        : key === "pro"
                          ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                          : "bg-muted text-muted-foreground"
                    }
                  >
                    ${tier.priceMonthly}/mo
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="p-5 space-y-4">
                {/* Competitor Limits */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <Label className="text-xs">Competitor Limit</Label>
                    <span className="font-mono text-muted-foreground">
                      {tier.maxCompetitors === -1 ? "Unlimited (-1)" : `${tier.maxCompetitors} max`}
                    </span>
                  </div>
                  <Input
                    type="number"
                    value={tier.maxCompetitors}
                    onChange={(e) =>
                      handleUpdateField(key, "maxCompetitors", parseInt(e.target.value, 10))
                    }
                  />
                  <p className="text-[11px] text-muted-foreground">Enter -1 for unlimited.</p>
                </div>

                {/* Monitored Pages per Competitor */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <Label className="text-xs">Pages per Competitor</Label>
                    <span className="font-mono text-muted-foreground">{tier.maxPagesPerCompetitor} pages</span>
                  </div>
                  <Input
                    type="number"
                    value={tier.maxPagesPerCompetitor}
                    onChange={(e) =>
                      handleUpdateField(key, "maxPagesPerCompetitor", parseInt(e.target.value, 10))
                    }
                  />
                </div>

                {/* AI Reasoning Depth */}
                <div className="space-y-1.5">
                  <Label className="text-xs">AI Reasoning Model</Label>
                  <select
                    value={tier.aiModel}
                    onChange={(e) => handleUpdateField(key, "aiModel", e.target.value)}
                    className="w-full bg-background border rounded-md px-3 py-2 text-xs"
                  >
                    <option value="heuristic">Rule-based Text Diffing Only</option>
                    <option value="gemini-2.0-flash">Gemini 2.0 Flash (Fast Strategic)</option>
                    <option value="gemini-1.5-pro">Gemini 1.5 Pro (Deep Strategic Analysis)</option>
                  </select>
                </div>

                {/* Allowed Frequencies */}
                <div className="space-y-2 pt-2 border-t">
                  <Label className="text-xs block">Allowed Crawl Frequencies</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {["weekly", "daily", "hourly", "15m"].map((freq) => {
                      const active = tier.allowedCrawlFrequencies?.includes(freq);
                      return (
                        <button
                          key={freq}
                          type="button"
                          onClick={() => handleToggleFrequency(key, freq)}
                          className={`text-xs px-2.5 py-1.5 rounded border text-left flex items-center justify-between transition-colors ${
                            active
                              ? "border-primary bg-primary/10 text-primary font-medium"
                              : "border-border text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          <span className="capitalize">{freq === "15m" ? "15-Min On-Demand" : freq}</span>
                          {active && <CheckCircle2 className="h-3 w-3" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Feature Toggles */}
                <div className="space-y-2 pt-2 border-t text-xs">
                  <Label className="text-xs block">Feature Gating</Label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tier.headlessBrowserEnabled}
                      onChange={(e) =>
                        handleUpdateField(key, "headlessBrowserEnabled", e.target.checked)
                      }
                      className="rounded border-border"
                    />
                    <span>Headless Browser Screenshots</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tier.pdfExportEnabled}
                      onChange={(e) =>
                        handleUpdateField(key, "pdfExportEnabled", e.target.checked)
                      }
                      className="rounded border-border"
                    />
                    <span>Executive PDF Export</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tier.webhooksEnabled}
                      onChange={(e) =>
                        handleUpdateField(key, "webhooksEnabled", e.target.checked)
                      }
                      className="rounded border-border"
                    />
                    <span>Slack &amp; Custom Webhooks</span>
                  </label>
                </div>
              </CardContent>
            </div>

            <CardFooter className="border-t p-4 bg-muted/20">
              <div className="w-full text-center text-xs text-muted-foreground font-mono">
                Tier Key: {key}
              </div>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
