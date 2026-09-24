import Link from "next/link";
import { AppHeader } from "@/components/dashboard/AppHeader";
import {
  Lock,
  Sparkles,
  ArrowLeft,
  Plus,
  ArrowRight,
  Globe,
  Calendar,
  Layers,
} from "lucide-react";
import { formatDate } from "@/lib/utils";

interface UntrackedChangePromptProps {
  change: {
    id: string;
    title: string;
    category: string;
    impact: string;
    detectedAt: Date | string;
    domain: {
      name: string;
      canonicalDomain: string;
    };
    page: {
      url: string;
      pageType: string;
    };
  };
}

export function UntrackedChangePrompt({ change }: UntrackedChangePromptProps) {
  return (
    <>
      <AppHeader title={`Vault: ${change.domain.name}`} />

      <main className="p-6 sm:p-8 space-y-6 max-w-4xl">
        <Link
          href={`/app/vault/${encodeURIComponent(change.domain.canonicalDomain)}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to {change.domain.name} in Vault</span>
        </Link>

        <div className="rounded-2xl border border-neutral-200/90 bg-white p-6 sm:p-10 shadow-xl shadow-neutral-900/5 relative overflow-hidden space-y-6">
          {/* Subtle gradient glow */}
          <div className="absolute -top-24 -right-24 w-72 h-72 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-neutral-900 text-white shadow-md">
              <Lock className="h-6 w-6 text-purple-400" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/60 mb-2">
                <Sparkles className="h-3 w-3" />
                <span>Radar Vault Catalog Change</span>
              </div>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-neutral-900 tracking-tight">
                Track {change.domain.name} to Unlock This Change
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 mt-1">
                This modification was cataloged on{" "}
                {change.domain.canonicalDomain}. Add this competitor to your
                active radar to unlock the side-by-side visual diff slider,
                exact source line changes, and Gemini AI motive decoding.
              </p>
            </div>
          </div>

          {/* Change Preview Card */}
          <div className="p-5 rounded-xl bg-neutral-50/80 border border-neutral-200/80 space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-mono font-semibold uppercase px-2 py-0.5 rounded bg-neutral-200/70 text-neutral-700">
                {change.category}
              </span>
              <span className="text-neutral-400 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                <span>Captured {formatDate(change.detectedAt)}</span>
              </span>
              <span className="text-neutral-400 flex items-center gap-1">
                <Globe className="h-3.5 w-3.5" />
                <span className="font-mono">
                  https://{change.domain.canonicalDomain}/••••••••
                </span>
              </span>
            </div>
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/70 uppercase tracking-wide">
                <Lock className="h-3 w-3 text-amber-600" />
                <span>Strategic Intelligence Redacted</span>
              </div>
              <h3 className="font-semibold text-base text-neutral-900">
                Commercial Surface Modification Detected on{" "}
                <span className="capitalize">
                  {change.page.pageType || "Surface"}
                </span>
              </h3>
            </div>
          </div>

          {/* Value inclusions */}
          <div className="grid sm:grid-cols-2 gap-3 text-xs text-neutral-600 pt-2 border-t border-neutral-100">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-purple-600 shrink-0" />
              <span>Full pixel-by-pixel visual diff slider</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-purple-600 shrink-0" />
              <span>Gemini AI motive analysis & why it matters</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-purple-600 shrink-0" />
              <span>Sales counter-scripts & rep battlecards</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-purple-600 shrink-0" />
              <span>Hourly automated crawl monitoring</span>
            </div>
          </div>

          {/* CTA Actions */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-4 border-t border-neutral-100">
            <Link
              href="/app/competitors"
              className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-900 hover:bg-black text-white px-6 py-3 text-sm font-semibold shadow-md transition-all active:scale-[0.99]"
            >
              <Plus className="h-4 w-4" />
              <span>Track {change.domain.name} on Radar</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href={`/app/vault/${encodeURIComponent(change.domain.canonicalDomain)}`}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 px-5 py-3 text-sm font-semibold text-neutral-700 hover:text-neutral-900 transition-colors"
            >
              <span>View Competitor in Vault</span>
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
