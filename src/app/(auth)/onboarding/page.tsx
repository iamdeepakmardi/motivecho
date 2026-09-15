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
  Radar,
  ArrowRight,
  Plus,
  X,
  Loader2,
  CheckCircle2,
  Globe,
  Sparkles,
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
  { name: "PostHog", domain: "posthog.com" },
  { name: "Vercel", domain: "vercel.com" },
  { name: "Supabase", domain: "supabase.com" },
  { name: "HubSpot", domain: "hubspot.com" },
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
    { name: "Notion", domain: "notion.so" },
  ]);
  const [customInput, setCustomInput] = useState("");

  // Load initial organization details if available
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
      toast.info(`${domain} is already added`);
      setCustomInput("");
      return;
    }

    const name = domainToName(domain);
    setCompetitors((prev) => [...prev, { name, domain }]);
    setCustomInput("");
    toast.success(`Added ${name} (${domain})`);

    // Pre-warm domain in vault and start screenshot capture immediately in background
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
      // Pre-warm preset domain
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
      toast.success(
        skipped
          ? "Workspace ready! Explore with sample data."
          : "Workspace set up! Starting automated competitor scans...",
      );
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
          // Prewarm domain in vault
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
    <div className="rounded-2xl border bg-card/90 p-6 md:p-8 shadow-xl backdrop-blur space-y-6">
      <div className="space-y-2 text-center">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Quickstart Setup (10 seconds)</span>
        </div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
          Set up your Motivecho
        </h1>
        <p className="text-muted-foreground text-sm max-w-md mx-auto">
          Start tracking competitor pricing shifts, messaging updates, and
          product launches in real time.
        </p>
      </div>

      <div className="space-y-5">
        {/* Workspace / Company Name */}
        <div className="space-y-2">
          <Label htmlFor="companyName" className="text-sm font-medium">
            Company or Workspace Name
          </Label>
          <Input
            id="companyName"
            placeholder="e.g. Acme Corp or Growth Radar"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="h-10"
          />
        </div>

        {/* Competitors Input */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium">
              Competitors to Monitor
            </Label>
            <span className="text-xs text-muted-foreground">
              {competitors.length} added
            </span>
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Globe className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Enter domain (e.g. stripe.com, figma.com)"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustom();
                  }
                }}
                className="pl-9 h-10"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={handleAddCustom}
              className="h-10 px-4"
            >
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          </div>

          {/* Active Competitors Pill Box */}
          {competitors.length > 0 ? (
            <div className="flex flex-wrap gap-2 p-3 rounded-xl border bg-muted/30 min-h-[52px] items-center">
              {competitors.map((comp) => (
                <Badge
                  key={comp.domain}
                  variant="secondary"
                  className="pl-2.5 pr-1.5 py-1 text-xs font-medium flex items-center gap-1.5 bg-background border shadow-xs"
                >
                  <span className="font-semibold">{comp.name}</span>
                  <span className="text-muted-foreground text-[11px]">
                    ({comp.domain})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemove(comp.domain)}
                    className="rounded-full hover:bg-muted p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          ) : (
            <div className="p-3 rounded-xl border border-dashed text-center text-xs text-muted-foreground">
              No competitors selected yet. Type a domain above or pick from
              popular suggestions below.
            </div>
          )}

          {/* Quick Add Suggestions */}
          <div className="space-y-1.5 pt-1">
            <p className="text-[11px] font-medium text-muted-foreground">
              Popular SaaS suggestions:
            </p>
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
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition-all cursor-pointer ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted/50 hover:bg-muted border-border/80 text-foreground"
                    }`}
                  >
                    {isSelected ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Plus className="h-3 w-3 text-muted-foreground" />
                    )}
                    <span>{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3 pt-2">
          <Button
            onClick={handleFinish}
            disabled={loading}
            className="w-full h-11 text-sm font-semibold gap-2 shadow-md"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Setting up radar...
              </>
            ) : (
              <>
                Launch Radar & Start Monitoring
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>

          <button
            type="button"
            onClick={handleSkip}
            disabled={loading}
            className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors py-1 cursor-pointer underline"
          >
            Skip for now &amp; explore with sample data →
          </button>
        </div>
      </div>
    </div>
  );
}
