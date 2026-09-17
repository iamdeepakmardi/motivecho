"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Plus,
  Play,
  Pause,
  RefreshCw,
  ExternalLink,
  Trash2,
  Activity,
  FileCode,
  Users,
  ShieldCheck,
  CheckCircle2,
  Globe,
  Loader2,
  Search,
  Filter,
  Layers,
  Sparkles,
  Clock,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SiteDetailsDrawer } from "./components/SiteDetailsDrawer";
import { GlobalDomainItem } from "@/lib/services/vault";
import { formatDistanceToNow, format } from "date-fns";
import { toast } from "sonner";

interface EnrichedDomainItem extends GlobalDomainItem {
  pagesCount?: number;
  sitemapPagesCount?: number;
  freshness?: "fresh" | "moderate" | "stale";
}

export default function AdminVaultDashboard() {
  const [domains, setDomains] = useState<EnrichedDomainItem[]>([]);
  const [stats, setStats] = useState<{
    totalDomains: number;
    activeDomains: number;
    pausedDomains: number;
    totalPagesDiscovered?: number;
    crawlHealthRate?: number;
    totalChanges: number;
    premiumUsersCount: number;
    freeUsersCount: number;
  }>({
    totalDomains: 0,
    activeDomains: 0,
    pausedDomains: 0,
    totalPagesDiscovered: 0,
    crawlHealthRate: 100,
    totalChanges: 0,
    premiumUsersCount: 0,
    freeUsersCount: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "paused" | "stale"
  >("all");
  const [industryFilter, setIndustryFilter] = useState<string>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [syncingDomain, setSyncingDomain] = useState<string | null>(null);
  const [isBatchSyncing, setIsBatchSyncing] = useState(false);

  // Inspector Drawer State
  const [inspectDomain, setInspectDomain] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<string>("sitemaps");

  // Form State
  const [formDomain, setFormDomain] = useState("");
  const [formName, setFormName] = useState("");
  const [formIndustry, setFormIndustry] = useState("Technology");
  const [formCustomSitemap, setFormCustomSitemap] = useState("");

  const fetchVaultData = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/vault/domains");
      const json = await res.json();
      if (json.success && json.data) {
        setDomains(json.data.domains || []);
        if (json.data.stats) setStats(json.data.stats);
      }
    } catch (err) {
      console.warn("Failed to fetch admin domains:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function loadData() {
      try {
        const res = await fetch("/api/admin/vault/domains");
        const json = await res.json();
        if (!ignore && json.success && json.data) {
          setDomains(json.data.domains || []);
          if (json.data.stats) setStats(json.data.stats);
        }
      } catch (err) {
        console.warn("Failed to fetch admin domains:", err);
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    }
    loadData();
    return () => {
      ignore = true;
    };
  }, []);

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formDomain || !formName) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/admin/vault/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: formDomain,
          name: formName,
          industry: formIndustry,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Domain added to Radar Vault!", {
          description: `Registered ${formDomain}. Initializing sitemap scans...`,
        });

        // Trigger automatic initial sitemap scan
        try {
          await fetch(
            `/api/admin/vault/domains/${encodeURIComponent(formDomain)}/sitemap`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                customSitemapUrl: formCustomSitemap || undefined,
              }),
            },
          );
        } catch {}

        setFormDomain("");
        setFormName("");
        setFormCustomSitemap("");
        setAddOpen(false);
        fetchVaultData();
      } else {
        toast.error("Failed to add domain", { description: data.error });
      }
    } catch {
      toast.error("Network error adding domain");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (
    domain: string,
    currentStatus: "active" | "paused",
  ) => {
    const nextStatus = currentStatus === "active" ? "paused" : "active";
    try {
      const res = await fetch("/api/admin/vault/domains", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain, status: nextStatus }),
      });
      if (res.ok) {
        toast.success(
          `Domain ${nextStatus === "active" ? "Resumed" : "Paused"}`,
        );
        setDomains((prev) =>
          prev.map((d) =>
            d.domain === domain ? { ...d, status: nextStatus } : d,
          ),
        );
      }
    } catch {
      toast.error("Status update failed");
    }
  };

  const handleTriggerSync = async (domain: string) => {
    setSyncingDomain(domain);
    toast.info(`Syncing live pages for ${domain}...`);
    try {
      const res = await fetch(
        `/api/admin/vault/domains/${encodeURIComponent(domain)}/sync`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ maxPages: 5 }),
        },
      );
      const data = await res.json();
      if (data.success) {
        toast.success("Sync Complete & Logged to Vault!", {
          description: data.message || `Refreshed checkpoints for ${domain}`,
        });
        fetchVaultData();
      } else {
        toast.error("Sync failed", { description: data.error });
      }
    } catch {
      toast.error("Manual sync failed");
    } finally {
      setSyncingDomain(null);
    }
  };

  const handleBatchSyncAll = async () => {
    setIsBatchSyncing(true);
    toast.info(
      "Triggering batch sync across all active domains in the Radar Vault...",
    );
    try {
      const res = await fetch("/api/admin/vault/sync-all", {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Batch sync complete!", {
          description: data.message,
        });
        fetchVaultData();
      } else {
        toast.error("Batch sync failed", { description: data.error });
      }
    } catch {
      toast.error("Batch sync network error");
    } finally {
      setIsBatchSyncing(false);
    }
  };

  const handleDeleteDomain = async (domain: string) => {
    if (
      !confirm(
        `Are you sure you want to stop tracking ${domain} in the Global Vault?`,
      )
    ) {
      return;
    }
    try {
      const res = await fetch(
        `/api/admin/vault/domains?domain=${encodeURIComponent(domain)}`,
        {
          method: "DELETE",
        },
      );
      if (res.ok) {
        toast.success(`Removed ${domain} from Global Vault`);
        setDomains((prev) => prev.filter((d) => d.domain !== domain));
      }
    } catch {
      toast.error("Deletion failed");
    }
  };

  const openDrawer = (domain: string, tab: string = "sitemaps") => {
    setInspectDomain(domain);
    setDrawerTab(tab);
    setDrawerOpen(true);
  };

  const industries = useMemo(() => {
    const set = new Set<string>();
    domains.forEach((d) => {
      if (d.industry) set.add(d.industry);
    });
    return Array.from(set);
  }, [domains]);

  const filteredDomains = domains.filter((d) => {
    const matchesSearch =
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.domain.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.industry.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === "all"
        ? true
        : statusFilter === "active"
          ? d.status === "active"
          : statusFilter === "paused"
            ? d.status === "paused"
            : d.freshness === "stale";

    const matchesIndustry =
      industryFilter === "all" ? true : d.industry === industryFilter;

    return matchesSearch && matchesStatus && matchesIndustry;
  });

  return (
    <div className="space-y-6">
      {/* Header & Main Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-[11px] font-mono font-semibold text-neutral-700 mb-2 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            RADAR VAULT COMMAND
          </div>
          <PageHeader
            title="Sites & Registry"
            description="Manage tracked domains, XML sitemaps, discovered routes, and trigger live crawl syncs."
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleBatchSyncAll}
            disabled={isBatchSyncing || domains.length === 0}
            className="h-9 gap-1.5 text-xs"
            title="Run batch sync across all active sites"
          >
            {isBatchSyncing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-primary" />
            )}
            <span>Batch Sync All</span>
          </Button>

          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger
              render={
                <Button className="h-9 bg-primary text-primary-foreground font-medium shadow-xs text-xs gap-1.5" />
              }
            >
              <Plus className="h-4 w-4" />
              Add Tracked Site
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Global Tracked Site</DialogTitle>
                <DialogDescription>
                  The global crawler will monitor this domain 24/7, inspect its
                  site.xml sitemaps, and record content diffs into the Radar
                  Vault.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleAddDomain} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="domain">Domain Name / URL</Label>
                  <Input
                    id="domain"
                    placeholder="e.g. openai.com or resend.com"
                    value={formDomain}
                    onChange={(e) => {
                      const clean = e.target.value
                        .replace(/^https?:\/\//, "")
                        .replace(/\/.*$/, "");
                      setFormDomain(clean);
                      if (!formName && clean) {
                        const capitalized = clean.split(".")[0];
                        setFormName(
                          capitalized.charAt(0).toUpperCase() +
                            capitalized.slice(1),
                        );
                      }
                    }}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="name">Company Name</Label>
                  <Input
                    id="name"
                    placeholder="e.g. OpenAI"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="custom-sitemap">
                    Custom site.xml / sitemap (optional)
                  </Label>
                  <Input
                    id="custom-sitemap"
                    placeholder="e.g. /site.xml or /sitemap.xml"
                    value={formCustomSitemap}
                    onChange={(e) => setFormCustomSitemap(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="industry">Industry Category</Label>
                  <Select
                    value={formIndustry}
                    onValueChange={(val) =>
                      setFormIndustry(val ?? "Technology")
                    }
                  >
                    <SelectTrigger id="industry">
                      <SelectValue placeholder="Select industry" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Fintech">Fintech</SelectItem>
                      <SelectItem value="Productivity">Productivity</SelectItem>
                      <SelectItem value="Developer Tools">
                        Developer Tools
                      </SelectItem>
                      <SelectItem value="Infrastructure">
                        Infrastructure
                      </SelectItem>
                      <SelectItem value="Design">Design</SelectItem>
                      <SelectItem value="CRM">CRM</SelectItem>
                      <SelectItem value="Customer Success">
                        Customer Success
                      </SelectItem>
                      <SelectItem value="Artificial Intelligence">
                        Artificial Intelligence
                      </SelectItem>
                      <SelectItem value="E-Commerce">E-Commerce</SelectItem>
                      <SelectItem value="Technology">Technology</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAddOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting || !formDomain}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />{" "}
                        Adding...
                      </>
                    ) : (
                      "Add to Radar Vault"
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Vault Telemetry KPI Stats */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
        <StatCard
          title="Total Tracked Sites"
          value={domains.length}
          description={`${stats.activeDomains} active • ${stats.pausedDomains} paused`}
          icon={<Globe className="h-4 w-4 text-primary" />}
        />
        <StatCard
          title="Discovered Routes (site.xml)"
          value={stats.totalPagesDiscovered || domains.length}
          description="Routes discovered via XML sitemaps"
          icon={<FileCode className="h-4 w-4 text-emerald-500" />}
        />
        <StatCard
          title="Vault Changes Recorded"
          value={stats.totalChanges}
          description="Monetized competitive moves"
          icon={<Sparkles className="h-4 w-4 text-amber-500" />}
        />
        <StatCard
          title="Crawl Health &amp; Freshness"
          value={`${stats.crawlHealthRate ?? 100}%`}
          description={`${stats.premiumUsersCount} Pro users subscribed`}
          icon={<Activity className="h-4 w-4 text-indigo-500" />}
        />
      </div>

      {/* Domain Registry Table Card */}
      <Card className="border shadow-xs">
        <CardHeader className="flex flex-col gap-4 border-b pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="h-4 w-4 text-primary" />
                Global Tracked Site Registry ({domains.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect discovered pages from site.xml/sitemaps, trigger manual
                live syncs, and monitor crawl telemetry.
              </CardDescription>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search site, domain, industry..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-xs bg-card"
              />
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-muted-foreground mr-1 text-[11px] uppercase font-mono">
                Status:
              </span>
              <Button
                variant={statusFilter === "all" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => setStatusFilter("all")}
              >
                All ({domains.length})
              </Button>
              <Button
                variant={statusFilter === "active" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs text-emerald-600 dark:text-emerald-400"
                onClick={() => setStatusFilter("active")}
              >
                ● Active ({stats.activeDomains})
              </Button>
              <Button
                variant={statusFilter === "paused" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs text-muted-foreground"
                onClick={() => setStatusFilter("paused")}
              >
                Paused ({stats.pausedDomains})
              </Button>
              <Button
                variant={statusFilter === "stale" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs text-amber-500"
                onClick={() => setStatusFilter("stale")}
              >
                Needs Sync
              </Button>
            </div>

            {industries.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground text-[11px] uppercase font-mono">
                  Industry:
                </span>
                <Select
                  value={industryFilter}
                  onValueChange={(val) => setIndustryFilter(val || "all")}
                >
                  <SelectTrigger className="h-7 text-xs w-36">
                    <SelectValue placeholder="All Industries" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Industries</SelectItem>
                    {industries.map((ind) => (
                      <SelectItem key={ind} value={ind}>
                        {ind}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="text-xs bg-muted/30">
                <TableHead>Domain &amp; Company</TableHead>
                <TableHead>Industry</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Discovered Routes</TableHead>
                <TableHead>Changes in Vault</TableHead>
                <TableHead>Last Crawled</TableHead>
                <TableHead className="text-right">Admin Controls</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-16">
                    <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto mb-2" />
                    <span className="text-xs text-muted-foreground">
                      Loading Radar Vault registry...
                    </span>
                  </TableCell>
                </TableRow>
              ) : filteredDomains.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center py-12 text-muted-foreground text-xs"
                  >
                    No tracked sites found matching current filters.
                  </TableCell>
                </TableRow>
              ) : (
                filteredDomains.map((dom) => {
                  const isSyncing = syncingDomain === dom.domain;
                  return (
                    <TableRow
                      key={dom.id}
                      className="hover:bg-muted/40 text-xs"
                    >
                      {/* Domain & Company */}
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Link
                            href={`/admin/vault/${encodeURIComponent(dom.domain)}`}
                          >
                            <div className="h-8 w-8 rounded-lg bg-muted border flex items-center justify-center overflow-hidden shrink-0 hover:ring-2 hover:ring-primary/40 transition-all">
                              {dom.logoUrl ? (
                                <Image
                                  src={dom.logoUrl}
                                  alt={dom.name}
                                  width={20}
                                  height={20}
                                  unoptimized
                                  className="h-5 w-5 object-contain"
                                />
                              ) : (
                                <Globe className="h-4 w-4 text-muted-foreground" />
                              )}
                            </div>
                          </Link>
                          <div>
                            <Link
                              href={`/admin/vault/${encodeURIComponent(dom.domain)}`}
                              className="font-semibold text-sm hover:text-primary transition-colors block"
                            >
                              {dom.name}
                            </Link>
                            <div className="text-[11px] text-muted-foreground font-mono flex items-center gap-1">
                              <span>{dom.domain}</span>
                              <a
                                href={`https://${dom.domain}`}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:text-primary inline-flex items-center"
                                title="Visit target site"
                              >
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            </div>
                          </div>
                        </div>
                      </TableCell>

                      {/* Industry */}
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="text-[10px] capitalize"
                        >
                          {dom.industry}
                        </Badge>
                      </TableCell>

                      {/* Status */}
                      <TableCell>
                        <Badge
                          variant={
                            dom.status === "active" ? "default" : "secondary"
                          }
                          className="text-[10px] capitalize"
                        >
                          {dom.status === "active" ? "● Active" : "Paused"}
                        </Badge>
                      </TableCell>

                      {/* Discovered Routes (Clickable) */}
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => openDrawer(dom.domain, "sitemaps")}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted/60 hover:bg-muted text-[11px] font-mono transition-colors border border-transparent hover:border-border"
                          title="Click to view discovered site.xml routes"
                        >
                          <FileCode className="h-3 w-3 text-emerald-500" />
                          <span>{dom.pagesCount ?? 1} routes</span>
                        </button>
                      </TableCell>

                      {/* Changes in Vault */}
                      <TableCell>
                        <Link
                          href={`/admin/vault/${encodeURIComponent(dom.domain)}?tab=changes`}
                          className="flex items-center gap-1.5 font-medium hover:text-primary transition-colors"
                        >
                          <Activity className="h-3.5 w-3.5 text-amber-500" />
                          <span>{dom.totalChangesCount}</span>
                        </Link>
                      </TableCell>

                      {/* Last Crawl status */}
                      <TableCell className="text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              dom.freshness === "fresh"
                                ? "bg-emerald-500"
                                : dom.freshness === "stale"
                                  ? "bg-amber-500"
                                  : "bg-blue-500"
                            }`}
                          />
                          <span>
                            {dom.lastScannedAt
                              ? formatDistanceToNow(
                                  new Date(dom.lastScannedAt),
                                  {
                                    addSuffix: true,
                                  },
                                )
                              : "Pending"}
                          </span>
                        </div>
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="text-right space-x-1">
                        {/* Instant Live Sync Button */}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => handleTriggerSync(dom.domain)}
                          disabled={isSyncing}
                          title="Trigger live re-crawl for this site"
                        >
                          {isSyncing ? (
                            <Loader2 className="h-3 w-3 animate-spin text-primary mr-1" />
                          ) : (
                            <RefreshCw className="h-3 w-3 mr-1" />
                          )}
                          <span className="hidden sm:inline">Sync Again</span>
                        </Button>

                        {/* Sitemaps Drawer Trigger */}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                          onClick={() => openDrawer(dom.domain, "sitemaps")}
                          title="View site.xml &amp; discovered routes"
                        >
                          <FileCode className="h-3 w-3 mr-1 text-primary" />
                          <span className="hidden sm:inline">site.xml</span>
                        </Button>

                        {/* Full In-Admin Dossier View (STRICTLY IN ADMIN!) */}
                        <Button
                          variant="default"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          asChild
                        >
                          <Link
                            href={`/admin/vault/${encodeURIComponent(dom.domain)}`}
                          >
                            <ChevronRight className="h-3 w-3 mr-1" />
                            <span className="hidden sm:inline">
                              Open Dossier
                            </span>
                          </Link>
                        </Button>

                        {/* Pause / Resume */}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-muted-foreground"
                          onClick={() =>
                            handleToggleStatus(dom.domain, dom.status)
                          }
                          title={
                            dom.status === "active"
                              ? "Pause tracking"
                              : "Resume tracking"
                          }
                        >
                          {dom.status === "active" ? (
                            <Pause className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5 text-emerald-500" />
                          )}
                        </Button>

                        {/* Delete */}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDeleteDomain(dom.domain)}
                          title="Remove domain"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* In-Admin Sliding Drawer */}
      <SiteDetailsDrawer
        domain={inspectDomain}
        open={drawerOpen}
        initialTab={drawerTab}
        onOpenChange={setDrawerOpen}
        onDomainUpdated={fetchVaultData}
      />
    </div>
  );
}
