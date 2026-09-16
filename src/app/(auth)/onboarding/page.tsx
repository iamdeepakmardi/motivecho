"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useAppStore } from "@/lib/mock-data/store";
import { toast } from "sonner";
import {
  ArrowRight,
  Plus,
  X,
  Loader2,
  Globe,
  Sparkles,
  Check,
} from "lucide-react";

interface CompetitorItem {
  name: string;
  domain: string;
}

const PRESET_COMPETITORS: CompetitorItem[] = [
  { name: "Stripe", domain: "stripe.com" },
  { name: "Linear", domain: "linear.app" },
  { name: "Notion", domain: "notion.so" },
  { name: "Figma", domain: "figma.com" },
];

function cleanDomain(input: string): string {
  return input
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
}

function domainToName(domain: string): string {
  const parts = domain.split(".");
  const root = parts[0] || domain;
  return root.charAt(0).toUpperCase() + root.slice(1);
}

export default function OnboardingPage() {
  const router = useRouter();
  const { completeOnboarding } = useAppStore();

  const [loading, setLoading] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [competitors, setCompetitors] = useState<CompetitorItem[]>([
    { name: "Linear", domain: "linear.app" },
  ]);
  const [customInput, setCustomInput] = useState("");

  useEffect(() => {
    fetch("/api/onboarding", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          if (data.data?.onboardingCompleted) {
            completeOnboarding();
            window.location.href = "/app/overview";
            return;
          }
          if (data.data?.companyName) {
            setCompanyName(data.data.companyName);
          }
        }
      })
      .catch(() => {});
  }, [completeOnboarding]);

  const handleAddCustom = () => {
    const raw = customInput.trim();
    if (!raw) return;

    const domain = cleanDomain(raw);
    if (!domain || domain.length < 3 || !domain.includes(".")) {
      toast.error("Please enter a valid domain (e.g. stripe.com)");
      return;
    }

    if (competitors.some((c) => c.domain === domain)) {
      setCustomInput("");
      return;
    }

    const name = domainToName(domain);
    setCompetitors((prev) => [...prev, { name, domain }]);
    setCustomInput("");

    fetch("/api/vault/prewarm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain, name }),
    }).catch(() => {});
  };

  const handleTogglePreset = (preset: CompetitorItem) => {
    if (competitors.some((c) => c.domain === preset.domain)) {
      setCompetitors((prev) => prev.filter((c) => c.domain !== preset.domain));
    } else {
      setCompetitors((prev) => [...prev, preset]);
      fetch("/api/vault/prewarm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: preset.domain, name: preset.name }),
      }).catch(() => {});
    }
  };

  const handleRemove = (domain: string) => {
    setCompetitors((prev) => prev.filter((c) => c.domain !== domain));
  };

  const submitOnboarding = async (
    competitorsToSave: CompetitorItem[],
    skipped = false,
  ) => {
    setLoading(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: companyName.trim() || "My Workspace",
          industry: "Technology",
          competitors: competitorsToSave,
          skipped,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to complete setup");
        setLoading(false);
        return;
      }

      completeOnboarding();
      window.location.href = "/app/overview";
    } catch {
      toast.error("Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  const handleFinish = () => {
    let finalCompetitors = [...competitors];
    const raw = customInput.trim();
    if (raw) {
      const domain = cleanDomain(raw);
      if (domain && domain.length >= 3 && domain.includes(".")) {
        if (!finalCompetitors.some((c) => c.domain === domain)) {
          const name = domainToName(domain);
          finalCompetitors.push({ name, domain });
          fetch("/api/vault/prewarm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ domain, name }),
          }).catch(() => {});
        }
      }
    }
    submitOnboarding(finalCompetitors, false);
  };

  const handleSkip = () => {
    submitOnboarding([], true);
  };

  return (
    <div className="rounded-2xl border bg-card/95 p-6 md:p-8 shadow-xl space-y-6 max-w-lg mx-auto">
      <div className="space-y-1.5 text-center">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold">
          <Sparkles className="h-3 w-3" />
          <span>Quick Setup</span>
        </div>
        <h1 className="text-xl md:text-2xl font-bold tracking-tight">
          Track Your First Competitors
        </h1>
        <p className="text-muted-foreground text-xs max-w-sm mx-auto">
          Motivecho detects website shifts, pricing updates, and strategic moves automatically.
        </p>
      </div>

      <div className="space-y-4">
        {/* Workspace Name */}
        <div className="space-y-1.5">
          <Label htmlFor="companyName" className="text-xs font-medium">
            Workspace Name
          </Label>
          <Input
            id="companyName"
            placeholder="e.g. Acme Inc or Growth Radar"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="h-9 text-sm"
          />
        </div>

        {/* Competitor Input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <Label className="font-medium">Competitors to Track</Label>
            <span className="text-muted-foreground">
              {competitors.length} selected
            </span>
          </div>

          <div className="relative">
            <Globe className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Type domain & hit Enter (e.g. stripe.com)"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddCustom();
                }
              }}
              className="pl-9 pr-14 h-9 text-sm"
            />
            {customInput.trim() && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleAddCustom}
                className="absolute right-1 top-1 h-7 text-xs px-2"
              >
                Add
              </Button>
            )}
          </div>

          {/* Active Competitors */}
          {competitors.length > 0 && (
            <div className="flex flex-wrap gap-1.5 p-2 rounded-lg border bg-muted/20 min-h-[40px] items-center">
              {competitors.map((comp) => (
                <span
                  key={comp.domain}
                  className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-0.5 rounded-md border bg-background text-xs font-medium"
                >
                  <span>{comp.name}</span>
                  <span className="text-[10px] text-muted-foreground font-mono">
                    ({comp.domain})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemove(comp.domain)}
                    className="text-muted-foreground hover:text-foreground rounded p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Quick-select Presets */}
          <div className="space-y-1 pt-1">
            <span className="text-[11px] text-muted-foreground">Quick add:</span>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_COMPETITORS.map((preset) => {
                const isSelected = competitors.some(
                  (c) => c.domain === preset.domain,
                );
                return (
                  <button
                    key={preset.domain}
                    type="button"
                    onClick={() => handleTogglePreset(preset)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs transition-colors ${
                      isSelected
                        ? "bg-primary text-primary-foreground font-semibold"
                        : "bg-muted/50 hover:bg-muted text-muted-foreground border"
                    }`}
                  >
                    {isSelected ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Plus className="h-3 w-3" />
                    )}
                    <span>{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-2">
          <Button
            onClick={handleFinish}
            disabled={loading}
            className="w-full h-10 text-sm font-semibold gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Setting up monitoring...
              </>
            ) : (
              <>
                Start Monitoring
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>

          <button
            type="button"
            onClick={handleSkip}
            disabled={loading}
            className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors py-1 cursor-pointer"
          >
            Skip for now &amp; explore workspace →
          </button>
        </div>
      </div>
    </div>
  );
}
