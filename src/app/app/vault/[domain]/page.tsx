/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Crown,
  Lock,
  Sparkles,
  ExternalLink,
  Plus,
  Check,
  Globe,
  Activity,
  Calendar,
  Layers,
  Zap,
  Info,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PaywallModal } from "@/components/vault/PaywallModal";
import { VisualDiffViewer } from "@/components/dashboard/VisualDiffViewer";
import { useAppStore } from "@/lib/mock-data/store";
import { GlobalDomainItem, GlobalTimelineItem } from "@/lib/services/vault";
import { format } from "date-fns";
import { toast } from "sonner";

export default function DomainTimelinePage({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const { domain: rawDomain } = use(params);
  const domain = decodeURIComponent(rawDomain).toLowerCase();
  const router = useRouter();

  const { competitors, addCompetitor } = useAppStore();
  const [domainInfo, setDomainInfo] = useState<GlobalDomainItem | null>(null);
  const [timeline, setTimeline] = useState<GlobalTimelineItem[]>([]);
  const [lockedCount, setLockedCount] = useState(0);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);

  useEffect(() => {
    async function loadTimeline() {
      try {
        const res = await fetch(
          `/api/vault/timeline?domain=${encodeURIComponent(domain)}`,
        );
        const data = await res.json();
        if (data.success && data.data) {
          setDomainInfo(data.data.domainInfo);
          setTimeline(data.data.changes || []);
          setLockedCount(data.data.lockedChangesCount || 0);
          setIsUnlocked(data.data.isUnlocked || false);
        }
      } catch (err) {
        console.warn("Failed to load domain timeline:", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadTimeline();
  }, [domain]);

  const isAlreadyTracked = competitors.some(
    (c) => c.domain.toLowerCase() === domain,
  );

  const [isTrackLoading, setIsTrackLoading] = useState(false);

  const handleTrackCompetitor = async () => {
    if (isAlreadyTracked || isTrackLoading) return;
    setIsTrackLoading(true);
    const name = domainInfo ? domainInfo.name : domain;
    try {
      const res = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          domain,
          industry: domainInfo ? domainInfo.industry : "Technology",
          monitoringFrequency: "daily",
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        addCompetitor(json.data);
        toast.success(`${name} added to your active competitors!`, {
          description: "We're now monitoring this site for live updates.",
        });
      } else {
        toast.error("Failed to add competitor", {
          description: json.error || "Please check your network or plan limit.",
        });
      }
    } catch {
      toast.error("Error adding competitor");
    } finally {
      setIsTrackLoading(false);
    }
  };

  const displayName = domainInfo ? domainInfo.name : domain;

  return (
    <div className="space-y-6">
      {/* Navigation & Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 mb-2 text-muted-foreground"
          asChild
        >
          <Link href="/app/vault">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Vault Directory
          </Link>
        </Button>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-muted border flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
              {domainInfo?.logoUrl ? (
                <Image
                  src={domainInfo.logoUrl}
                  alt={displayName}
                  width={32}
                  height={32}
                  unoptimized
                  className="h-8 w-8 object-contain"
                />
              ) : (
                <Globe className="h-7 w-7 text-muted-foreground" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">
                  {displayName}
                </h1>
                <Badge variant="outline" className="text-xs">
                  {domainInfo?.industry || "Technology"}
                </Badge>
                <Badge
                  variant="secondary"
                  className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                >
                  ● Global Radar Active
                </Badge>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 font-mono">
                <a
                  href={`https://${domain}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline flex items-center gap-1"
                >
                  {domain} <ExternalLink className="h-3 w-3" />
                </a>
                <span>•</span>
                <span>
                  Tracking since{" "}
                  {domainInfo
                    ? format(new Date(domainInfo.trackingSince), "MMMM yyyy")
                    : "January 2024"}
                </span>
                <span>•</span>
                <span>{timeline.length} total changes in archive</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-center">
            <Button
              variant={isAlreadyTracked ? "secondary" : "outline"}
              onClick={handleTrackCompetitor}
              disabled={isAlreadyTracked}
            >
              {isAlreadyTracked ? (
                <>
                  <Check className="mr-2 h-4 w-4 text-emerald-500" />
                  In Your Competitors
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  Add to My Competitors
                </>
              )}
            </Button>
            <Button
              onClick={() => setIsPaywallOpen(true)}
              className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-medium shadow-md shadow-amber-500/20"
            >
              <Crown className="mr-2 h-4 w-4 fill-current" />
              Unlock 1-Year History
            </Button>
          </div>
        </div>
      </div>

      {/* Paywall Banner for locked history */}
      {lockedCount > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-lg bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold">
                🔒 {lockedCount} older competitive changes are locked in the
                Radar Vault
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                Free view includes recent activity. Upgrade to Radar Vault Pro
                to reveal full before/after snapshots and AI impact analysis for
                all {timeline.length} historical moves.
              </div>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setIsPaywallOpen(true)}
            className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs shrink-0"
          >
            <Crown className="mr-1.5 h-3.5 w-3.5 fill-current" />
            Unlock All {lockedCount} Locked Changes
          </Button>
        </div>
      )}

      {/* Vertical Timeline */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            Global Change Timeline for {displayName}
          </h2>
          <span className="text-xs text-muted-foreground">
            {timeline.length} detected iterations
          </span>
        </div>

        {timeline.length === 0 ? (
          <Card className="p-8 text-center border-dashed bg-muted/10 space-y-3">
            <div className="h-12 w-12 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
              <Activity className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-semibold text-base">
                Continuous Monitoring Active
              </h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Initial baseline snapshot is captured for {displayName}. When
                the crawler detects a live content update, pricing change, or
                redesign, the before/after comparison and AI analysis will
                appear here.
              </p>
            </div>
          </Card>
        ) : (
          <div className="space-y-4 relative before:absolute before:inset-0 before:left-4 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-primary/40 before:via-border before:to-transparent">
            {timeline.map((item, idx) => {
              if (item.isLocked) {
                return (
                  <div
                    key={item.id}
                    onClick={() => setIsPaywallOpen(true)}
                    className="relative pl-10 group cursor-pointer"
                  >
                    {/* Timeline Dot with Lock */}
                    <div className="absolute left-1.5 top-3.5 h-6 w-6 rounded-full border border-amber-500/40 bg-background text-amber-500 flex items-center justify-center shadow-sm z-10 group-hover:scale-110 transition-transform">
                      <Lock className="h-3 w-3" />
                    </div>

                    {/* Blurred Lock Card */}
                    <Card className="border-dashed border-amber-500/30 bg-amber-500/[0.02] hover:bg-amber-500/[0.05] transition-all p-4 relative overflow-hidden shadow-sm">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className="bg-amber-500/10 text-amber-500 border-amber-500/30 text-[10px]"
                          >
                            🔒 LOCKED HISTORICAL CHANGE
                          </Badge>
                          <Badge
                            variant="outline"
                            className="text-[10px] capitalize"
                          >
                            {item.pageType} page
                            {item.changeType !== item.pageType
                              ? ` • ${item.changeType}`
                              : ""}
                          </Badge>
                        </div>
                        <span className="text-xs text-muted-foreground font-mono">
                          {format(new Date(item.detectedAt), "MMMM yyyy")}
                        </span>
                      </div>

                      {/* Headline is visible to show value */}
                      <div className="font-semibold text-sm text-foreground/90 flex items-center gap-2">
                        <span>{item.title}</span>
                      </div>

                      {/* Content is blurred with frosted glass */}
                      <div className="relative mt-2.5 pt-2 border-t border-dashed border-muted">
                        <div className="select-none blur-[5px] opacity-40 text-xs space-y-1">
                          <p>
                            Historical update recorded by continuous global
                            radar before your account join date. Contains full
                            extracted diff and AI strategic implications.
                          </p>
                          <div className="grid grid-cols-2 gap-2 mt-2">
                            <div className="p-2 bg-red-500/10 rounded">
                              Previous Copy & Structure
                            </div>
                            <div className="p-2 bg-green-500/10 rounded">
                              Modified Content & Pricing Tiers
                            </div>
                          </div>
                        </div>

                        {/* Unlock Overlay Trigger */}
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-background/90 backdrop-blur border-amber-500/40 text-amber-600 dark:text-amber-400 text-xs shadow-md group-hover:border-amber-500 transition-colors"
                          >
                            <Lock className="mr-1.5 h-3.5 w-3.5" />
                            Click to Unlock AI Explanation & Visual Diff
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </div>
                );
              }

              return (
                <div key={item.id} className="relative pl-10 group">
                  {/* Timeline Dot */}
                  <div className="absolute left-2.5 top-3.5 h-4 w-4 rounded-full border-2 border-primary bg-background shadow-sm z-10 group-hover:scale-125 transition-transform" />

                  <Card className="border hover:border-primary/40 transition-all p-4 shadow-sm bg-card">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className={`text-[10px] capitalize font-medium ${
                            item.impact === "high"
                              ? "bg-red-500/10 text-red-500 border-red-500/20"
                              : item.impact === "medium"
                                ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                                : "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                          }`}
                        >
                          {item.impact} impact
                        </Badge>
                        <Badge
                          variant="secondary"
                          className="text-[10px] capitalize"
                        >
                          {item.pageType} page
                        </Badge>
                        {item.changeType !== item.pageType && (
                          <Badge
                            variant="outline"
                            className="text-[10px] capitalize"
                          >
                            {item.changeType}
                          </Badge>
                        )}
                      </div>

                      <span className="text-xs text-muted-foreground">
                        {format(
                          new Date(item.detectedAt),
                          "MMM d, yyyy 'at' h:mm a",
                        )}
                      </span>
                    </div>

                    <h3 className="font-semibold text-sm text-foreground mb-1.5">
                      {item.title}
                    </h3>

                    <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                      {item.aiExplanation}
                    </p>

                    {item.beforeScreenshotUrl && item.afterScreenshotUrl && (
                      <div className="pt-2 pb-2 border-t">
                        <VisualDiffViewer
                          beforeUrl={item.beforeScreenshotUrl}
                          afterUrl={item.afterScreenshotUrl}
                          competitorName={displayName}
                          changeTitle={item.title}
                          pagePath={item.pageType === "homepage" ? "/" : `/${item.pageType}`}
                          detectedAt={item.detectedAt}
                        />
                      </div>
                    )}

                    {!item.beforeScreenshotUrl && item.afterScreenshotUrl && (
                      <div className="pt-2 pb-2 border-t">
                        <div className="relative rounded-lg overflow-hidden border bg-muted/30 max-h-64">
                          <img
                            src={item.afterScreenshotUrl}
                            alt={`${displayName} snapshot`}
                            className="w-full h-auto object-top object-cover"
                          />
                        </div>
                      </div>
                    )}

                    {(item.beforeSnippet || item.afterSnippet) && (
                      <div className="grid sm:grid-cols-2 gap-2 text-xs pt-2 border-t">
                        {item.beforeSnippet && (
                          <div className="p-2.5 rounded-lg bg-red-500/5 border border-red-500/20 text-red-700 dark:text-red-400">
                            <span className="text-[10px] uppercase font-bold block mb-1 tracking-wider opacity-70">
                              Before
                            </span>
                            <p className="line-clamp-3">{item.beforeSnippet}</p>
                          </div>
                        )}
                        {item.afterSnippet && (
                          <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400">
                            <span className="text-[10px] uppercase font-bold block mb-1 tracking-wider opacity-70">
                              After
                            </span>
                            <p className="line-clamp-3">{item.afterSnippet}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Paywall Modal */}
      <PaywallModal
        open={isPaywallOpen}
        onOpenChange={setIsPaywallOpen}
        domainName={displayName}
        lockedCount={lockedCount}
      />
    </div>
  );
}
