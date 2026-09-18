"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  Plus,
  Search,
  ExternalLink,
  Globe,
  Trash2,
  Loader2,
  AlertTriangle,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAppStore } from "@/lib/mock-data/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Competitor } from "@/lib/mock-data/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

export default function CompetitorsList() {
  const { competitors, competitorPages, addCompetitor, deleteCompetitor } =
    useAppStore();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [competitorToDelete, setCompetitorToDelete] =
    useState<Competitor | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Check if non-competitor domain types exist
  const hasMultipleTypes = useMemo(() => {
    return competitors.some(
      (c) => c.domainType && c.domainType !== "competitor",
    );
  }, [competitors]);

  const filteredCompetitors = competitors.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.industry.toLowerCase().includes(search.toLowerCase()) ||
      c.domain.toLowerCase().includes(search.toLowerCase());
    const matchesType =
      typeFilter === "all" || (c.domainType || "competitor") === typeFilter;
    return matchesSearch && matchesType;
  });

  const handleDeleteCompetitor = async () => {
    if (!competitorToDelete) return;
    const compId = competitorToDelete.id;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/competitors/${compId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error("Failed to delete competitor", {
          description: data.error || "Could not delete competitor.",
        });
        return;
      }
      deleteCompetitor(compId);
      toast.success("Competitor deleted", {
        description: `${competitorToDelete.name} has been removed from monitoring.`,
      });
      setCompetitorToDelete(null);
    } catch {
      toast.error("Network error while deleting competitor.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Competitors"
        description="Domains continuously monitored for visual updates, pricing shifts, and strategic positioning."
        action={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>
              <Plus className="mr-2 h-4 w-4" />
              Add Competitor
            </DialogTrigger>
            <AddCompetitorDialog
              competitors={competitors}
              onAdd={(competitor) => {
                addCompetitor(competitor);
                setOpen(false);
              }}
            />
          </Dialog>
        }
      />

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative flex-1 w-full max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
          <Input
            placeholder="Filter by name or domain..."
            className="pl-9 h-9 rounded-lg border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {hasMultipleTypes && (
          <div className="flex items-center gap-1.5 self-start sm:self-auto bg-neutral-100 dark:bg-neutral-800/80 p-1 rounded-lg">
            {[
              { id: "all", label: "All" },
              { id: "competitor", label: "Competitors" },
              { id: "own", label: "Own Site" },
              { id: "partner", label: "Partners" },
            ].map((tab) => (
              <Button
                key={tab.id}
                variant={typeFilter === tab.id ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setTypeFilter(tab.id)}
                className={`text-xs h-7 px-2.5 rounded-md font-medium transition-all ${
                  typeFilter === tab.id
                    ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-900 dark:text-white"
                    : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* Clean Competitors Table */}
      <div className="border border-neutral-200/80 rounded-2xl bg-white shadow-xs overflow-hidden dark:bg-neutral-900/50 dark:border-neutral-800">
        <Table>
          <TableHeader className="bg-neutral-50/70 border-b border-neutral-200/70 dark:bg-neutral-900/80 dark:border-neutral-800">
            <TableRow>
              <TableHead className="font-medium text-neutral-600 dark:text-neutral-400">Competitor</TableHead>
              <TableHead className="font-medium text-neutral-600 dark:text-neutral-400">Tracked Pages</TableHead>
              <TableHead className="font-medium text-neutral-600 dark:text-neutral-400">Status</TableHead>
              <TableHead className="font-medium text-neutral-600 dark:text-neutral-400">Latest Movement</TableHead>
              <TableHead className="text-right font-medium text-neutral-600 dark:text-neutral-400">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {filteredCompetitors.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center py-12 text-neutral-500 dark:text-neutral-400"
                >
                  <div className="space-y-2">
                    <p className="text-sm">No competitors match your criteria.</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setOpen(true)}
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      Add a competitor
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredCompetitors.map((comp) => {
                const pages = competitorPages[comp.id] || comp.pages || [];
                const pageCount = pages.length > 0 ? pages.length : 1;

                return (
                  <TableRow key={comp.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-900/60 transition-colors">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                          {comp.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/app/competitors/${comp.id}`}
                              className="font-semibold hover:underline text-sm text-neutral-900 dark:text-neutral-100"
                            >
                              {comp.name}
                            </Link>
                            {comp.domainType && comp.domainType !== "competitor" && (
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0 capitalize border-neutral-200 dark:border-neutral-700"
                              >
                                {comp.domainType}
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-1 mt-0.5">
                            <span className="truncate">{comp.domain}</span>
                            <a
                              href={`https://${comp.domain}`}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-neutral-900 dark:hover:text-white"
                              title="Visit live domain"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Link
                        href={`/app/competitors/${comp.id}#pages`}
                        className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white font-mono"
                      >
                        <Globe className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                        <span>
                          {pageCount} {pageCount === 1 ? "page" : "pages"}
                        </span>
                      </Link>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            comp.status === "active"
                              ? "bg-emerald-500 animate-pulse"
                              : "bg-amber-500"
                          }`}
                        />
                        <span className="capitalize text-neutral-600 dark:text-neutral-400">
                          {comp.status}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="text-xs text-muted-foreground">
                        {comp.lastChangeAt ? (
                          format(new Date(comp.lastChangeAt), "MMM d, yyyy")
                        ) : (
                          <span className="italic">Awaiting scan</span>
                        )}
                        {comp.changesCount > 0 && (
                          <span className="ml-1 text-[11px] text-muted-foreground/80">
                            ({comp.changesCount}{" "}
                            {comp.changesCount === 1 ? "diff" : "diffs"})
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" className="h-8 text-xs gap-1" asChild>
                          <Link href={`/app/competitors/${comp.id}`}>
                            View Hub
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:text-destructive h-8 w-8 p-0"
                          onClick={() => setCompetitorToDelete(comp)}
                          title="Delete Competitor"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Confirmation Modal for Deleting Competitor */}
      <Dialog
        open={!!competitorToDelete}
        onOpenChange={(isOpen) => !isOpen && setCompetitorToDelete(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="h-10 w-10 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mb-2">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <DialogTitle>Delete {competitorToDelete?.name}?</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <strong>{competitorToDelete?.name}</strong> (
              {competitorToDelete?.domain})? This will remove all monitored pages,
              snapshots, and detected changes.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setCompetitorToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteCompetitor}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete Competitor"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// AddCompetitorDialog — 1-step smart input with auto-detection & zero input loss
// ---------------------------------------------------------------------------

function normalizeDomainInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "");
}

function guessNameFromDomain(domain: string): string {
  const base = domain
    .replace(/^www\./, "")
    .split(".")[0]
    .replace(/[-_]/g, " ");
  if (!base) return "Competitor";
  return base.charAt(0).toUpperCase() + base.slice(1);
}

interface AddCompetitorDialogProps {
  competitors: Competitor[];
  onAdd: (competitor: Competitor) => void;
}

function AddCompetitorDialog({ competitors, onAdd }: AddCompetitorDialogProps) {
  const [domainInput, setDomainInput] = useState("");
  const [customName, setCustomName] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [industry, setIndustry] = useState("Software / SaaS");
  const [domainType, setDomainType] = useState<
    "competitor" | "own" | "partner" | "market_signal"
  >("competitor");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    "pricing",
    "product",
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const normalized = normalizeDomainInput(domainInput);
  const derivedName = customName.trim() || (normalized ? guessNameFromDomain(normalized) : "");

  const existingMatch = normalized
    ? competitors.find((c) => normalizeDomainInput(c.domain) === normalized)
    : null;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!normalized || existingMatch || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: derivedName || guessNameFromDomain(normalized),
          domain: normalized,
          industry: industry.trim() || "Technology",
          domainType,
          featureCategories: selectedCategories,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error("Failed to add competitor", {
          description: data.error || "Please check the domain or your subscription limits.",
        });
        return;
      }

      if (data.data) {
        onAdd(data.data);
        toast.success(`${data.data.name} added`, {
          description: "Autonomous monitoring has begun.",
        });
        setDomainInput("");
        setCustomName("");
        setSelectedCategories(["pricing", "product"]);
        setShowAdvanced(false);
      }
    } catch {
      toast.error("Network error while adding competitor. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DialogContent className="sm:max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <DialogHeader>
          <DialogTitle>Add Competitor to Monitor</DialogTitle>
          <DialogDescription>
            Enter the website address to start tracking visual updates, pricing shifts, and sales signals.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="domain-input">Website or Domain</Label>
            <div className="relative">
              <Globe className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="domain-input"
                className="pl-9 h-10"
                placeholder="e.g. stripe.com or https://linear.app"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                autoFocus
                required
              />
            </div>

            {existingMatch && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1 font-medium">
                <AlertTriangle className="h-3.5 w-3.5" />
                {existingMatch.name} ({existingMatch.domain}) is already tracked in your workspace.
              </p>
            )}

            {normalized && !existingMatch && (
              <p className="text-xs text-muted-foreground mt-1">
                Will track as:{" "}
                <strong className="text-foreground">{derivedName}</strong>{" "}
                (<span className="font-mono">{normalized}</span>)
              </p>
            )}
          </div>

          {/* Target Focus Areas / Feature Categories */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-foreground">
                Priority Monitoring Areas
              </Label>
              <span className="text-[11px] text-muted-foreground">
                Auto-scans matching routes
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "pricing", label: "Pricing & Plans" },
                { id: "product", label: "Features & Platform" },
                { id: "changelog", label: "Changelog & Releases" },
                { id: "docs", label: "Docs & Developer API" },
              ].map((cat) => {
                const checked = selectedCategories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategories((prev) =>
                        checked
                          ? prev.filter((c) => c !== cat.id)
                          : [...prev, cat.id],
                      );
                    }}
                    className={cn(
                      "flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs text-left transition-all",
                      checked
                        ? "border-primary bg-primary/10 text-primary font-medium dark:bg-primary/20"
                        : "border-border text-muted-foreground hover:border-foreground/30",
                    )}
                  >
                    <Checkbox
                      checked={checked}
                      className="pointer-events-none"
                    />
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Collapsible Advanced Options Toggle */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 font-medium"
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>{showAdvanced ? "Hide options" : "Custom name & category"}</span>
            </button>

            {showAdvanced && (
              <div className="mt-3 p-3 rounded-lg border bg-muted/30 space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="custom-name" className="text-xs">
                    Custom Company Name
                  </Label>
                  <Input
                    id="custom-name"
                    placeholder={derivedName || "e.g. Stripe"}
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="custom-industry" className="text-xs">
                    Industry
                  </Label>
                  <Input
                    id="custom-industry"
                    placeholder="e.g. Fintech, Developer Tools"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="submit"
            disabled={!normalized || !!existingMatch || isSubmitting}
            className="w-full sm:w-auto"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Adding...
              </>
            ) : (
              "Start Monitoring"
            )}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
