"use client";

import { useState } from "react";
import {
  Sparkles,
  Sliders,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Info,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

interface CompetitorAlertRulesCardProps {
  domainId: string;
  domainName: string;
  initialPrompt?: string | null;
  initialThreshold?: number;
}

const FEATURE_PRESETS = [
  {
    id: "features",
    label: "🚀 Feature Launches",
    badge: "Recommended",
    prompt:
      "Alert me when they launch new product features, expand capabilities, release tools, or publish changelog updates. Ignore design tweaks and minor copy edits.",
  },
  {
    id: "integrations",
    label: "🔌 Integrations & APIs",
    badge: "Ecosystem",
    prompt:
      "Alert me when they release new third-party integrations, API endpoints, SDK versions, or developer platform capabilities.",
  },
  {
    id: "enterprise",
    label: "🏢 Enterprise & Security",
    badge: "B2B Gates",
    prompt:
      "Alert me when features are moved to enterprise tiers, or when they add SSO, SCIM, RBAC, audit logs, or SOC2/HIPAA compliance.",
  },
  {
    id: "positioning",
    label: "🎯 Positioning & Value Prop",
    badge: "Messaging",
    prompt:
      "Alert me when their homepage headline, value proposition, core product claims, or target customer framing shifts.",
  },
];

export function CompetitorAlertRulesCard({
  domainId,
  domainName,
  initialPrompt,
  initialThreshold = 70,
}: CompetitorAlertRulesCardProps) {
  const [prompt, setPrompt] = useState<string>(
    initialPrompt || FEATURE_PRESETS[0].prompt,
  );
  const [threshold, setThreshold] = useState<number>(initialThreshold);
  const [saving, setSaving] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<string | null>(
    FEATURE_PRESETS.find((p) => p.prompt === initialPrompt)?.id ||
      (initialPrompt ? null : "features"),
  );

  const handleSelectPreset = (presetId: string, presetPrompt: string) => {
    setActivePreset(presetId);
    setPrompt(presetPrompt);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/domains/${domainId}/alert-rules`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relevancePrompt: prompt,
          relevanceThreshold: threshold,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update alert rules");
      }

      toast.success(`Feature alert rules saved for ${domainName}`, {
        description: `Autonomous scans will filter changes with a ${threshold}% feature relevance gate.`,
      });
    } catch (err: any) {
      toast.error(err.message || "Failed to save alert rules");
    } finally {
      setSaving(false);
    }
  };

  const getThresholdLabel = (val: number) => {
    if (val >= 85)
      return {
        text: "Strict (Flagship launches & major moves only)",
        color: "text-red-700 bg-red-50 border-red-200",
      };
    if (val >= 70)
      return {
        text: "Balanced (Recommended — all new features & gates)",
        color: "text-emerald-700 bg-emerald-50 border-emerald-200",
      };
    return {
      text: "Comprehensive (All product copy & minor phrasing)",
      color: "text-blue-700 bg-blue-50 border-blue-200",
    };
  };

  const currentThresholdStatus = getThresholdLabel(threshold);

  return (
    <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center">
              <Sparkles className="h-4 w-4" />
            </div>
            <h3 className="font-display font-bold text-base text-neutral-900">
              Feature Radar & AI Alert Rules
            </h3>
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            Define what feature launches, integrations, or capability shifts
            trigger high-priority alerts vs quiet Vault logs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border ${currentThresholdStatus.color}`}
          >
            Sensitivity: {threshold}%
          </span>
        </div>
      </div>

      {/* Feature Presets */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-neutral-700 block">
          Feature Monitoring Focus:
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {FEATURE_PRESETS.map((preset) => {
            const isSelected = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id, preset.prompt)}
                className={`p-3 rounded-xl text-left border transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                  isSelected
                    ? "border-purple-600 bg-purple-50/40 shadow-xs ring-1 ring-purple-600"
                    : "border-neutral-200/80 bg-neutral-50/40 hover:bg-neutral-50 hover:border-neutral-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-900">
                    {preset.label}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      isSelected
                        ? "bg-purple-200 text-purple-900"
                        : "bg-neutral-200/70 text-neutral-600"
                    }`}
                  >
                    {preset.badge}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500 line-clamp-2 leading-relaxed">
                  {preset.prompt}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Prompt Textarea */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-neutral-700">
            Active Relevance Instructions (Evaluated by Gemini AI):
          </label>
          <span className="text-[11px] text-neutral-400 font-mono">
            {prompt.length} characters
          </span>
        </div>
        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            setActivePreset(null);
          }}
          placeholder="e.g. Alert me whenever they announce new features, integrations, or change plan limits. Ignore pricing and design tweaks."
          className="w-full text-xs text-neutral-800 p-3 rounded-xl border border-neutral-200 bg-white focus:outline-hidden focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition-all font-sans leading-relaxed resize-none"
        />
      </div>

      {/* Threshold Slider */}
      <div className="p-4 rounded-xl bg-neutral-50/80 border border-neutral-200/60 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="h-3.5 w-3.5 text-neutral-500" />
            <span className="text-xs font-semibold text-neutral-800">
              Notification Trigger Threshold
            </span>
          </div>
          <span className="text-xs font-bold text-neutral-900 font-mono">
            {threshold}%
          </span>
        </div>

        <input
          type="range"
          min={50}
          max={90}
          step={5}
          value={threshold}
          onChange={(e) => setThreshold(Number(e.target.value))}
          className="w-full h-1.5 bg-neutral-200 rounded-lg appearance-none cursor-pointer accent-purple-600"
        />

        <div className="flex items-center justify-between text-[10px] text-neutral-400 font-mono">
          <span>50% (Comprehensive)</span>
          <span className="font-semibold text-purple-700">70% (Balanced)</span>
          <span>90% (Strict)</span>
        </div>

        <p className="text-[11px] text-neutral-500 leading-relaxed flex items-center gap-1.5 pt-1">
          <Info className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
          <span>
            Changes scoring{" "}
            <strong className="text-neutral-700">&ge; {threshold}%</strong> fire
            active Email & Slack notifications. Changes scoring{" "}
            <strong className="text-neutral-700">&lt; {threshold}%</strong> are
            stored quietly in the Radar Vault changelog without disturbing your
            team.
          </span>
        </p>
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-end pt-1">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
        >
          {saving ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Saving Rules...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Save Alert Rules</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
