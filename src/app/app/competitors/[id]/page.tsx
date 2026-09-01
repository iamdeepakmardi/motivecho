"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/mock-data/store";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  ExternalLink,
  Activity,
  Zap,
  Play,
  Pause,
  RefreshCw,
  Loader2,
  Globe,
  Plus,
  Compass,
  Check,
  AlertCircle,
  Trash2,
  Image as ImageIcon,
  CheckCircle2,
} from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { StatCard } from "@/components/dashboard/StatCard";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { validateCompetitorUrl } from "@/lib/utils/url-validator";
import { DiscoveredRoute } from "@/lib/services/crawler/sitemap";
import { CompetitorPage } from "@/lib/mock-data/types";

export default function CompetitorDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { 
    competitors, 
    competitorPages, 
    changes, 
    toggleMonitoringStatus, 
    addChange,
    addCompetitorPage,
    removeCompetitorPage,
    togglePageMonitoring,
  } = useAppStore();

  const [isScanning, setIsScanning] = useState(false);
  const [addPageOpen, setAddPageOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [inputUrl, setInputUrl] = useState("");
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveredRoutes, setDiscoveredRoutes] = useState<DiscoveredRoute[]>([]);
  const [selectedRoutes, setSelectedRoutes] = useState<Set<string>>(new Set());
  const [isAddingBatch, setIsAddingBatch] = useState(false);

  const comp = competitors.find((c) => c.id === id);
  const currentPages: CompetitorPage[] = (comp ? competitorPages[comp.id] : []) || [];

  // If no pages yet, initialize root homepage
  useEffect(() => {
    if (comp && currentPages.length === 0) {
      addCompetitorPage(comp.id, {
        id: `page-${comp.id}-root`,
        competitorId: comp.id,
        url: `https://${comp.domain}`,
        path: "/",
        pageType: "homepage",
        status: "active",
        discoveredVia: "manual",
        lastCrawledAt: new Date().toISOString(),
      });
    }
  }, [comp, currentPages.length, addCompetitorPage]);

  const compChanges = changes
    .filter((c) => c.competitorId === id)
    .sort(
      (a, b) =>
        new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
    );

  // Live URL validation for manual route addition
  const validation = comp ? validateCompetitorUrl(inputUrl, comp.domain) : { isValid: false, normalizedUrl: "", normalizedPath: "", pageType: "other" as const };

  const handleScanNow = async () => {
    if (!comp) return;
    setIsScanning(true);
    toast("Live crawl initiated", {
      description: `Scanning ${comp.domain} routes for changes...`,
    });
    try {
      const activeList = currentPages.filter(p => p.status === "active");
      const targetPage = activeList[0] || { path: "/", url: `https://${comp.domain}` };

      const res = await fetch(`/api/competitors/${comp.id}/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          competitorId: comp.id,
          competitorName: comp.name,
          domain: comp.domain,
          url: targetPage.url,
        }),
      });
      const data = await res.json();
      if (data.success && data.data?.change) {
        addChange(data.data.change);
        toast.success("Scan Complete", {
          description: `Detected update: ${data.data.change.title}`,
        });
      } else {
        toast.info("Scan Complete", {
          description: "No new changes detected across tracked routes.",
        });
      }
    } catch {
      toast.error("Scan Failed", {
        description: "Could not complete live scan.",
      });
    } finally {
      setIsScanning(false);
    }
  };

  const handleAddPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comp || !validation.isValid) return;

    const pageId = `page-${comp.id}-${validation.normalizedPath.replace(/[^a-zA-Z0-9]/g, "_") || "root"}`;

    const newPage: CompetitorPage = {
      id: pageId,
      competitorId: comp.id,
      url: validation.normalizedUrl,
      path: validation.normalizedPath,
      pageType: validation.pageType,
      status: "active",
      discoveredVia: "manual",
      lastCrawledAt: new Date().toISOString(),
    };

    addCompetitorPage(comp.id, newPage);
    toast.success("Page added & baseline initialized", {
      description: `Monitoring ${validation.normalizedPath} on Supabase Storage.`,
    });

    // Also trigger background baseline capture via API
    try {
      fetch(`/api/competitors/${comp.id}/pages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputUrl: validation.normalizedUrl,
          competitorDomain: comp.domain,
          competitorName: comp.name,
          discoveredVia: "manual",
        }),
      });
    } catch {
      // safe fallback
    }

    setInputUrl("");
    setAddPageOpen(false);
  };

  const handleDiscoverSitemap = async () => {
    if (!comp) return;
    setIsDiscovering(true);
    setDiscoverOpen(true);
    try {
      const res = await fetch(`/api/competitors/${comp.id}/discover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: comp.domain }),
      });
      const data = await res.json();
      if (data.success && data.data?.routes) {
        const routes: DiscoveredRoute[] = data.data.routes;
        setDiscoveredRoutes(routes);
        // Pre-select routes not already tracked
        const existingPaths = new Set(currentPages.map(p => p.path));
        const initialSelected = new Set<string>();
        routes.forEach(r => {
          if (!existingPaths.has(r.path)) {
            initialSelected.add(r.path);
          }
        });
        setSelectedRoutes(initialSelected);
      }
    } catch {
      toast.error("Discovery error", { description: "Failed to parse sitemap." });
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleAddDiscoveredBatch = async () => {
    if (!comp) return;
    setIsAddingBatch(true);
    const routesToAdd = discoveredRoutes.filter(r => selectedRoutes.has(r.path));

    for (const r of routesToAdd) {
      const pageId = `page-${comp.id}-${r.path.replace(/[^a-zA-Z0-9]/g, "_") || "root"}`;
      addCompetitorPage(comp.id, {
        id: pageId,
        competitorId: comp.id,
        url: r.url,
        path: r.path,
        pageType: r.pageType,
        status: "active",
        discoveredVia: r.discoveredVia,
        lastCrawledAt: new Date().toISOString(),
      });
    }

    toast.success("Routes added to monitor", {
      description: `Added ${routesToAdd.length} discovered routes for ${comp.name}.`,
    });

    setIsAddingBatch(false);
    setDiscoverOpen(false);
  };

  if (!comp) {
    return (
      <div className="text-center py-24">
        <h2 className="text-2xl font-semibold">Competitor not found</h2>
        <Button variant="link" onClick={() => router.push("/app/competitors")}>
          Back to list
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 mb-2 text-muted-foreground"
          asChild
        >
          <Link href="/app/competitors">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Competitors
          </Link>
        </Button>
        <PageHeader
          title={comp.name}
          description={`${comp.domain} • ${comp.industry}`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={handleScanNow} disabled={isScanning}>
                {isScanning ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Scanning...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" /> Scan All Pages
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => toggleMonitoringStatus(comp.id)}
              >
                {comp.status === "active" ? (
                  <>
                    <Pause className="mr-2 h-4 w-4" /> Pause Monitoring
                  </>
                ) : (
                  <>
                    <Play className="mr-2 h-4 w-4" /> Resume Monitoring
                  </>
                )}
              </Button>
              <Button variant="outline" asChild>
                <a
                  href={`https://${comp.domain}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Visit Site <ExternalLink className="ml-2 h-4 w-4" />
                </a>
              </Button>
            </div>
          }
        />
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard title="Risk Score" value={`${comp.riskScore}/100`} />
        <StatCard
          title="Monitored Pages"
          value={currentPages.length}
          icon={<Globe className="h-4 w-4 text-primary" />}
        />
        <StatCard
          title="Total Changes"
          value={comp.changesCount}
          icon={<Activity className="h-4 w-4" />}
        />
        <StatCard
          title="High Impact"
          value={comp.highImpactChangesCount}
          icon={<Zap className="h-4 w-4 text-amber-500" />}
        />
      </div>

      {/* Tracked Routes & Sitemap Explorer */}
      <Card id="pages" className="border-primary/20 shadow-sm">
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary" /> Tracked Routes & Pages ({currentPages.length})
            </CardTitle>
            <CardDescription>
              Two-tier monitoring: Fast HTML hash check + automated Cloudflare Puppeteer screenshots on change.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {/* Sitemap Discovery Button */}
            <Button variant="outline" size="sm" onClick={handleDiscoverSitemap}>
              <Compass className="mr-1.5 h-4 w-4 text-primary" /> Discover via Sitemap
            </Button>

            {/* Manual Add Page Dialog */}
            <Dialog open={addPageOpen} onOpenChange={setAddPageOpen}>
              <DialogTrigger render={<Button size="sm" />}>
                <Plus className="mr-1.5 h-4 w-4" /> Add Page
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Route to Monitor</DialogTitle>
                  <DialogDescription>
                    Enter a relative path (e.g. <code className="text-primary">/pricing</code>) or full URL matching <code className="text-primary">{comp.domain}</code>.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleAddPage} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="url">Route Path or URL</Label>
                    <Input
                      id="url"
                      placeholder={`/pricing or https://${comp.domain}/changelog`}
                      value={inputUrl}
                      onChange={(e) => setInputUrl(e.target.value)}
                      required
                    />

                    {/* Real-time Domain Validation Feedback */}
                    {inputUrl.trim() && (
                      <div className={`text-xs flex items-center gap-1.5 p-2 rounded-md ${
                        validation.isValid 
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20" 
                          : "bg-destructive/10 text-destructive border border-destructive/20"
                      }`}>
                        {validation.isValid ? (
                          <>
                            <Check className="h-4 w-4 shrink-0" />
                            <span>Valid target: <strong>{validation.normalizedPath}</strong> ({validation.pageType})</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            <span>{validation.errorMessage || `Domain must match ${comp.domain}`}</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setAddPageOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={!validation.isValid}>
                      Add & Capture Baseline
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="divide-y rounded-md border">
            {currentPages.map((page) => (
              <div key={page.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 gap-3 hover:bg-muted/40 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
                    <ImageIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold">{page.path}</span>
                      <Badge variant="outline" className="text-[10px] capitalize">
                        {page.pageType}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px]">
                        {page.discoveredVia}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                      <span>{page.url}</span>
                      <span>•</span>
                      <span>Last checked: {page.lastCrawledAt ? format(new Date(page.lastCrawledAt), "MMM d, h:mm a") : "Pending"}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => togglePageMonitoring(comp.id, page.id)}
                  >
                    {page.status === "active" ? (
                      <span className="text-emerald-500 font-medium">Active</span>
                    ) : (
                      <span className="text-muted-foreground">Paused</span>
                    )}
                  </Button>
                  {page.path !== "/" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                      onClick={() => removeCompetitorPage(comp.id, page.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Sitemap Discovery Modal */}
      <Dialog open={discoverOpen} onOpenChange={setDiscoverOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-primary" /> Discovered Routes via Sitemap
            </DialogTitle>
            <DialogDescription>
              We parsed <code className="text-primary">{comp.domain}/robots.txt</code> and sitemap indexes. Select pages to monitor.
            </DialogDescription>
          </DialogHeader>

          {isDiscovering ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Inspecting sitemap indexes & navigation tree...</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
              {discoveredRoutes.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No additional sitemap routes found. You can add routes manually above.
                </div>
              ) : (
                discoveredRoutes.map((route) => {
                  const isSelected = selectedRoutes.has(route.path);
                  const isAlreadyTracked = currentPages.some(p => p.path === route.path);

                  return (
                    <div
                      key={route.path}
                      onClick={() => {
                        if (isAlreadyTracked) return;
                        const next = new Set(selectedRoutes);
                        if (isSelected) next.delete(route.path);
                        else next.add(route.path);
                        setSelectedRoutes(next);
                      }}
                      className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                        isAlreadyTracked
                          ? "opacity-50 cursor-not-allowed bg-muted"
                          : isSelected
                          ? "border-primary bg-primary/5"
                          : "hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`flex h-5 w-5 items-center justify-center rounded border ${
                          isSelected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/30"
                        }`}>
                          {isSelected && <Check className="h-3.5 w-3.5" />}
                        </div>
                        <div>
                          <div className="font-mono text-sm font-medium">{route.path}</div>
                          <div className="text-xs text-muted-foreground">{route.url}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="capitalize text-[11px]">{route.pageType}</Badge>
                        {isAlreadyTracked && <Badge variant="secondary" className="text-[10px]">Already Tracked</Badge>}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          <DialogFooter className="flex items-center justify-between">
            <div className="text-xs text-muted-foreground">
              {selectedRoutes.size} selected
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDiscoverOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleAddDiscoveredBatch}
                disabled={selectedRoutes.size === 0 || isAddingBatch}
              >
                {isAddingBatch ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Adding...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-1.5 h-4 w-4" /> Add Selected Routes
                  </>
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-6 md:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Current State</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <strong className="block mb-1">Headline</strong>
                <p className="text-muted-foreground">
                  &quot;{comp.currentHeadline}&quot;
                </p>
              </div>
              <div>
                <strong className="block mb-1">Positioning</strong>
                <p className="text-muted-foreground">
                  {comp.currentPositioning}
                </p>
              </div>
              <div>
                <strong className="block mb-1">Pricing</strong>
                <p className="text-muted-foreground">
                  {comp.currentPricingSummary}
                </p>
              </div>
              <div>
                <strong className="block mb-1">Feature Categories</strong>
                <div className="flex flex-wrap gap-2 mt-2">
                  {comp.featureCategories.map((cat) => (
                    <Badge key={cat} variant="secondary">
                      {cat}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Changes</CardTitle>
              <Button variant="link" asChild>
                <Link href={`/app/changes?competitor=${comp.id}`}>
                  View all
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {compChanges.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-sm">
                  No changes detected yet. Click &quot;Scan All Pages&quot; to run an immediate check.
                </div>
              ) : (
                <div className="space-y-4 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
                  {compChanges.slice(0, 5).map((change) => (
                    <div
                      key={change.id}
                      className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active"
                    >
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border bg-background shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10">
                        <div
                          className={`w-2.5 h-2.5 rounded-full ${change.impact === "high" ? "bg-red-500" : change.impact === "medium" ? "bg-amber-500" : "bg-green-500"}`}
                        ></div>
                      </div>
                      <Card className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 shadow-sm hover:shadow-md transition-shadow">
                        <div className="flex items-center justify-between mb-1">
                          <Badge variant="outline" className="capitalize">
                            {change.type}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(change.detectedAt), "MMM d, h:mm a")}
                          </span>
                        </div>
                        <Link
                          href={`/app/changes/${change.id}`}
                          className="font-semibold text-sm hover:underline line-clamp-1 mb-1"
                        >
                          {change.title}
                        </Link>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {change.aiExplanation}
                        </p>
                      </Card>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
