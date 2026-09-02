"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Crown,
  Plus,
  Play,
  Pause,
  RefreshCw,
  ExternalLink,
  Trash2,
  Activity,
  Layers,
  Users,
  ShieldCheck,
  CheckCircle2,
  Globe,
  Loader2,
  Search,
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
import { GlobalDomainItem } from "@/lib/services/vault";
import { format } from "date-fns";
import { toast } from "sonner";

export default function AdminVaultDashboard() {
  const [domains, setDomains] = useState<GlobalDomainItem[]>([]);
  const [stats, setStats] = useState<{
    totalDomains: number;
    activeDomains: number;
    pausedDomains: number;
    totalChanges: number;
    premiumUsersCount: number;
    freeUsersCount: number;
  }>({
    totalDomains: 10,
    activeDomains: 10,
    pausedDomains: 0,
    totalChanges: 312,
    premiumUsersCount: 1,
    freeUsersCount: 3,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [scanningDomain, setScanningDomain] = useState<string | null>(null);

  // Form State
  const [formDomain, setFormDomain] = useState("");
  const [formName, setFormName] = useState("");
  const [formIndustry, setFormIndustry] = useState("Technology");

  async function fetchVaultData() {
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
  }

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
        toast.success("Domain added to 24/7 Global Vault!", {
          description: `Now continuously tracking ${formDomain}`,
        });
        setFormDomain("");
        setFormName("");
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
          {
            description: `Tracking for ${domain} is now ${nextStatus}.`,
          },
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

  const handleTriggerScan = async (domain: string) => {
    setScanningDomain(domain);
    toast.info(`Initiating Global Crawl for ${domain}...`);
    try {
      const res = await fetch("/api/admin/vault/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Crawl Complete & Logged to Vault!", {
          description: data.data?.title || `Recorded new update for ${domain}`,
        });
        fetchVaultData();
      }
    } catch {
      toast.error("Manual crawl failed");
    } finally {
      setScanningDomain(null);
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

  const filteredDomains = domains.filter(
    (d) =>
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.domain.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.industry.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/30 text-xs font-semibold mb-1">
            <Crown className="h-3 w-3 fill-current" />
            ADMIN MASTER CONTROL
          </div>
          <PageHeader
            title="Radar Vault Admin Console"
            description="Manage background global crawlers, tracked domain registry, and tenant access tiers."
          />
        </div>

        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger
            render={
              <Button className="bg-primary text-primary-foreground font-medium shadow-sm" />
            }
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Tracked Domain
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Global Tracked Domain</DialogTitle>
              <DialogDescription>
                The global crawler will monitor this domain 24/7 forever and log
                changes into the Radar Vault.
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
                <Label htmlFor="industry">Industry Category</Label>
                <Select
                  value={formIndustry}
                  onValueChange={(val) => setFormIndustry(val ?? "Technology")}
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
                    "Add to Global Radar"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Vault Telemetry Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard
          title="Total Domains Tracked"
          value={domains.length}
          icon={<Globe className="h-4 w-4 text-primary" />}
        />
        <StatCard
          title="Total Changes in Vault"
          value={stats.totalChanges}
          icon={<Activity className="h-4 w-4 text-amber-500" />}
        />
        <StatCard
          title="Vault Pro Users"
          value={stats.premiumUsersCount}
          icon={<Crown className="h-4 w-4 text-amber-500" />}
        />
        <StatCard
          title="Free Tier Users"
          value={stats.freeUsersCount}
          icon={<Users className="h-4 w-4 text-muted-foreground" />}
        />
      </div>

      {/* Domain Registry Table Card */}
      <Card className="border shadow-sm">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary" />
              Global Tracked Domain Registry ({domains.length})
            </CardTitle>
            <CardDescription>
              Admin-managed silent crawler registry. Changes captured here are
              automatically monetized in Radar Vault.
            </CardDescription>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Filter domains..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-8 text-xs bg-card"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Domain & Company</TableHead>
                <TableHead>Industry</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Changes in Vault</TableHead>
                <TableHead>Last Scan</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredDomains.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center py-12 text-muted-foreground text-sm"
                  >
                    No domains found matching &quot;{searchQuery}&quot;.
                  </TableCell>
                </TableRow>
              ) : (
                filteredDomains.map((dom) => (
                  <TableRow key={dom.id} className="hover:bg-muted/40">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-muted border flex items-center justify-center overflow-hidden shrink-0">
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
                        <div>
                          <div className="font-semibold text-sm">
                            {dom.name}
                          </div>
                          <div className="text-xs text-muted-foreground font-mono">
                            {dom.domain}
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge variant="outline" className="text-xs capitalize">
                        {dom.industry}
                      </Badge>
                    </TableCell>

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

                    <TableCell>
                      <div className="flex items-center gap-1.5 font-medium text-sm">
                        <Activity className="h-3.5 w-3.5 text-primary" />
                        <span>{dom.totalChangesCount}</span>
                      </div>
                    </TableCell>

                    <TableCell className="text-xs text-muted-foreground">
                      {dom.lastScannedAt
                        ? format(new Date(dom.lastScannedAt), "MMM d, h:mm a")
                        : "Pending"}
                    </TableCell>

                    <TableCell className="text-right space-x-1">
                      {/* Trigger Scan Button */}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        onClick={() => handleTriggerScan(dom.domain)}
                        disabled={scanningDomain === dom.domain}
                        title="Trigger immediate live crawl"
                      >
                        {scanningDomain === dom.domain ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        <span className="ml-1 hidden sm:inline">Scan</span>
                      </Button>

                      {/* Pause / Resume */}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs"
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
                          <>
                            <Pause className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="ml-1 hidden sm:inline">Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 text-emerald-500" />
                            <span className="ml-1 hidden sm:inline text-emerald-500">
                              Resume
                            </span>
                          </>
                        )}
                      </Button>

                      {/* View Vault Timeline */}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        asChild
                      >
                        <Link href={`/app/vault/${dom.domain}`} target="_blank">
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span className="ml-1 hidden sm:inline">Vault</span>
                        </Link>
                      </Button>

                      {/* Delete */}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => handleDeleteDomain(dom.domain)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
