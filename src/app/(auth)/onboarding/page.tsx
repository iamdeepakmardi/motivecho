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
    <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 md:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-6 max-w-lg mx-auto">
      <div className="space-y-1.5 text-center">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-800 border border-neutral-200 text-xs font-mono font-medium dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700">
          <Sparkles className="h-3 w-3 text-neutral-600 dark:text-neutral-400" />
          <span>Quick Setup</span>
        </div>
        <h1 className="font-display text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
          Track Your First Competitors
        </h1>
        <p className="text-neutral-500 text-xs max-w-sm mx-auto">
          Motivecho detects website shifts, pricing updates, and strategic moves automatically.
        </p>
      </div>

      <div className="space-y-4">
        {/* Workspace Name */}
        <div className="space-y-1.5">
          <Label htmlFor="companyName" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Workspace Name
          </Label>
          <Input
            id="companyName"
            placeholder="e.g. Acme Inc or Growth Radar"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="h-10 text-sm rounded-lg border-neutral-200 dark:border-neutral-800"
          />
        </div>

        {/* Competitor Input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <Label className="font-medium text-neutral-700 dark:text-neutral-300">Competitors to Track</Label>
            <span className="text-xs font-mono text-neutral-400">
              {competitors.length} selected
            </span>
          </div>

          <div className="relative">
            <Globe className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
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
              className="pl-9 pr-14 h-10 text-sm rounded-lg border-neutral-200 dark:border-neutral-800"
            />
            {customInput.trim() && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleAddCustom}
                className="absolute right-1.5 top-1.5 h-7 text-xs px-2.5 rounded-md hover:bg-neutral-100"
              >
                Add
              </Button>
            )}
          </div>

          {/* Active Competitors */}
          {competitors.length > 0 && (
            <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl border border-neutral-200/80 bg-neutral-50/50 min-h-[42px] items-center dark:bg-neutral-900/50 dark:border-neutral-800">
              {competitors.map((comp) => (
                <span
                  key={comp.domain}
                  className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-800 shadow-2xs dark:bg-neutral-800 dark:border-neutral-700 dark:text-neutral-200"
                >
                  <span>{comp.name}</span>
                  <span className="text-[10px] text-neutral-400 font-mono">
                    ({comp.domain})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemove(comp.domain)}
                    className="text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 rounded p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Quick-select Presets */}
          <div className="space-y-1.5 pt-1">
            <span className="text-[11px] font-mono text-neutral-400">Quick add:</span>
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
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs transition-all ${
                      isSelected
                        ? "bg-black text-white font-medium border border-black shadow-xs"
                        : "bg-white hover:bg-neutral-50 text-neutral-700 border border-neutral-200 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800"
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
        <div className="space-y-2 pt-3">
          <Button
            onClick={handleFinish}
            disabled={loading}
            className="w-full h-10 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 text-xs font-medium dark:hover:ring-neutral-800 transition-all gap-2"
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
            className="w-full text-center text-xs text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors py-1 cursor-pointer"
          >
            Skip for now &amp; explore workspace →
          </button>
        </div>
      </div>
    </div>
  );
}
