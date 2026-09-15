"use client";

import { useState } from "react";
import Link from "next/link";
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
import {
  Plus,
  Search,
  ExternalLink,
  Globe,
  Compass,
  Trash2,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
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

export default function CompetitorsList() {
  const { competitors, competitorPages, addCompetitor, deleteCompetitor } =
    useAppStore();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [competitorToDelete, setCompetitorToDelete] =
    useState<Competitor | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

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
        title="Market Intelligence & Competitor Radar"
        description="Monitor competitor moves, your own domain for drift & regressions, technology partners, and emerging market signals."
        action={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>
              <Plus className="mr-2 h-4 w-4" />
              Add Domain to Monitor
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

      {/* Filter Tabs for Domain Types */}
      <div className="flex flex-wrap items-center gap-2 border-b pb-3">
        {[
          { id: "all", label: "All Monitored Domains", count: competitors.length },
          {
            id: "competitor",
            label: "Competitors 🎯",
            count: competitors.filter(
              (c) => (c.domainType || "competitor") === "competitor",
            ).length,
          },
          {
            id: "own",
            label: "Own Sites 🏢",
            count: competitors.filter((c) => c.domainType === "own").length,
          },
          {
            id: "partner",
            label: "Tech Partners 🤝",
            count: competitors.filter((c) => c.domainType === "partner").length,
          },
          {
            id: "market_signal",
            label: "Market Signals 📡",
            count: competitors.filter(
              (c) => c.domainType === "market_signal",
            ).length,
          },
        ].map((tab) => (
          <Button
            key={tab.id}
            variant={typeFilter === tab.id ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setTypeFilter(tab.id)}
            className="text-xs h-8 gap-1.5"
          >
            <span>{tab.label}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground font-mono">
              {tab.count}
            </span>
          </Button>
        ))}
      </div>

      <div className="flex items-center gap-4 bg-card p-4 border rounded-lg">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search domains or companies..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="border rounded-lg bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Company</TableHead>
              <TableHead>Industry</TableHead>
              <TableHead>Tracked Routes</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Risk Score</TableHead>
              <TableHead>Recent Changes</TableHead>
              <TableHead>Last Change</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredCompetitors.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-8 text-muted-foreground"
                >
                  No competitors found. Click &quot;Add Competitor&quot; to
                  begin.
                </TableCell>
              </TableRow>
            ) : (
              filteredCompetitors.map((comp) => {
                const pages = competitorPages[comp.id] || comp.pages || [];
                const pageCount = pages.length > 0 ? pages.length : 1;

                return (
                  <TableRow key={comp.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
                          {comp.name.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Link
                              href={`/app/competitors/${comp.id}`}
                              className="font-medium hover:underline"
                            >
                              {comp.name}
                            </Link>
                            {comp.domainType === "own" && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-blue-500/30 text-blue-600 dark:text-blue-400 bg-blue-500/5 font-normal">
                                Own Site 🏢
                              </Badge>
                            )}
                            {comp.domainType === "partner" && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-purple-500/30 text-purple-600 dark:text-purple-400 bg-purple-500/5 font-normal">
                                Partner 🤝
                              </Badge>
                            )}
                            {comp.domainType === "market_signal" && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/5 font-normal">
                                Signal 📡
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            {comp.domain}
                            <a
                              href={`https://${comp.domain}`}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-foreground"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{comp.industry}</TableCell>
                    <TableCell>
                      <Link
                        href={`/app/competitors/${comp.id}#pages`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline bg-primary/5 px-2 py-1 rounded-md border border-primary/20"
                      >
                        <Globe className="h-3.5 w-3.5" />
                        {pageCount} {pageCount === 1 ? "page" : "pages"}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div
                          className={`h-2 w-2 rounded-full ${
                            comp.status === "active"
                              ? "bg-green-500"
                              : comp.status === "paused"
                                ? "bg-amber-500"
                                : "bg-red-500"
                          }`}
                        />
                        <span className="capitalize text-sm">
                          {comp.status}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          comp.riskScore > 75
                            ? "destructive"
                            : comp.riskScore > 40
                              ? "secondary"
                              : "outline"
                        }
                      >
                        {comp.riskScore}/100
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <span className="font-medium">{comp.changesCount}</span>{" "}
                        total
                        {comp.highImpactChangesCount > 0 && (
                          <span className="text-destructive ml-2 font-medium">
                            ({comp.highImpactChangesCount} high)
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(comp.lastChangeAt), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/app/competitors/${comp.id}`}>
                            <Compass className="h-3.5 w-3.5 mr-1" /> View Hub
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:text-destructive h-8 w-8 p-0"
                          onClick={() => setCompetitorToDelete(comp)}
                          title="Delete Competitor"
                        >
                          <Trash2 className="h-4 w-4" />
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
              {competitorToDelete?.domain})? This will permanently delete all
              monitored pages, crawl history, visual snapshots, and detected
              changes. This action cannot be undone.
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
// AddCompetitorDialog — domain-first, 2-step smart form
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

/** Generate plausible domain variants the user might mean */
function getDomainSuggestions(normalized: string): string[] {
  if (!normalized) return [];
  const suggestions: string[] = [];
  suggestions.push(normalized);
  const parts = normalized.split(".");
  if (parts.length === 2) {
    // bare domain like stripe.com → also offer www.stripe.com
    suggestions.push(`www.${normalized}`);
  } else if (!normalized.includes(".")) {
    // no TLD typed yet → suggest common TLDs
    suggestions.push(`${normalized}.com`);
    suggestions.push(`${normalized}.io`);
    suggestions.push(`www.${normalized}.com`);
  }
  return [...new Set(suggestions)];
}

/** Derive a best-guess company name from a domain (stripe.com → Stripe) */
function guessNameFromDomain(domain: string): string {
  const base = domain
    .replace(/^www\./, "")
    .split(".")[0]
    .replace(/-/g, " ")
    .replace(/_/g, " ");
  return base.charAt(0).toUpperCase() + base.slice(1);
}

interface AddCompetitorDialogProps {
  competitors: Competitor[];
  onAdd: (competitor: Competitor) => void;
}

function AddCompetitorDialog({ competitors, onAdd }: AddCompetitorDialogProps) {
  const [step, setStep] = useState<"domain" | "details">("domain");
  const [domainInput, setDomainInput] = useState("");
  const [selectedDomain, setSelectedDomain] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [industryInput, setIndustryInput] = useState("");
  const [domainType, setDomainType] = useState<
    "competitor" | "own" | "partner" | "market_signal"
  >("competitor");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const normalized = normalizeDomainInput(domainInput);
  const suggestions = getDomainSuggestions(normalized);

  // Live check: does this domain already exist in the workspace?
  const existingMatch =
    normalized !== ""
      ? (competitors.find(
          (c) => normalizeDomainInput(c.domain) === normalized,
        ) ?? null)
      : null;

  const handleDomainNext = () => {
    if (!normalized || existingMatch) return;
    const canonical = normalized;
    setSelectedDomain(canonical);
    setNameInput(guessNameFromDomain(canonical));
    setStep("details");
  };

  const handleSelectSuggestion = (domain: string) => {
    setSelectedDomain(domain);
    setNameInput(guessNameFromDomain(domain));
  };

  const handleBack = () => {
    setStep("domain");
  };

  const resetForm = () => {
    setStep("domain");
    setDomainInput("");
    setSelectedDomain("");
    setNameInput("");
    setIndustryInput("");
    setDomainType("competitor");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedDomain || !nameInput || !industryInput) return;
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nameInput.trim(),
          domain: selectedDomain,
          industry: industryInput.trim(),
          domainType,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error("Failed to add competitor", {
          description:
            data.error ||
            "Unable to add competitor. Please check the domain or tier limits.",
        });
        return;
      }
      if (data.data) {
        onAdd(data.data);
        toast.success("Competitor added", {
          description: `${data.data.name} is now being monitored.`,
        });
        resetForm();
      }
    } catch {
      toast.error("Network error while adding competitor. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DialogContent className="sm:max-w-md">
      {step === "domain" ? (
        <>
          <DialogHeader>
            <DialogTitle>Add Competitor</DialogTitle>
            <DialogDescription>
              Enter the competitor&apos;s domain. We&apos;ll check if
              you&apos;re already tracking it before proceeding.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="domain-step1">Domain</Label>
              <div className="relative">
                <Globe className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="domain-step1"
                  className="pl-9"
                  placeholder="stripe.com or https://stripe.com"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleDomainNext();
                    }
                  }}
                  autoFocus
                />
              </div>

              {/* Already tracking banner */}
              {existingMatch && (
                <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 p-3 text-sm">
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-amber-800 dark:text-amber-300">
                      Already tracking this competitor
                    </p>
                    <p className="text-amber-700 dark:text-amber-400 truncate">
                      <span className="font-semibold">{existingMatch.name}</span>{" "}
                      ({existingMatch.domain}) is already in your workspace.
                    </p>
                    <Link
                      href={`/app/competitors/${existingMatch.id}`}
                      className="inline-flex items-center gap-1 mt-1 text-amber-700 dark:text-amber-300 hover:underline font-medium"
                    >
                      View competitor hub
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              )}

              {/* Domain suggestions / quick-select chips */}
              {normalized && !existingMatch && suggestions.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground font-medium">
                    Suggested domains
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setDomainInput(s)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-foreground hover:bg-primary/10 hover:border-primary/40 transition-colors"
                      >
                        <Globe className="h-3 w-3 text-muted-foreground" />
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              onClick={handleDomainNext}
              disabled={!normalized || !!existingMatch}
              className="w-full sm:w-auto"
            >
              Continue →
            </Button>
          </DialogFooter>
        </>
      ) : (
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Competitor Details</DialogTitle>
            <DialogDescription>
              Select the exact domain variant and fill in the company details.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Domain picker — clickable chips */}
            <div className="space-y-2">
              <Label>Domain</Label>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSelectSuggestion(s)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      selectedDomain === s
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-muted/50 text-foreground hover:bg-primary/10 hover:border-primary/40"
                    }`}
                  >
                    <Globe className="h-3 w-3 opacity-70" />
                    {s}
                  </button>
                ))}
              </div>
              {selectedDomain && (
                <p className="text-xs text-muted-foreground">
                  Will monitor:{" "}
                  <span className="font-medium text-foreground">
                    {selectedDomain}
                  </span>
                </p>
              )}
            </div>

            {/* Company Name — pre-filled from domain guess */}
            <div className="space-y-2">
              <Label htmlFor="comp-name">Company Name</Label>
              <Input
                id="comp-name"
                required
                placeholder="e.g. Stripe, Linear"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
              />
            </div>

            {/* Industry */}
            <div className="space-y-2">
              <Label htmlFor="comp-industry">Industry</Label>
              <Input
                id="comp-industry"
                required
                placeholder="e.g. Fintech, Developer Tools"
                value={industryInput}
                onChange={(e) => setIndustryInput(e.target.value)}
              />
            </div>

            {/* Domain Purpose Selector (Market Intelligence) */}
            <div className="space-y-2 pt-1">
              <Label>Domain Purpose (Market Intelligence Layer)</Label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    type: "competitor",
                    icon: "🎯",
                    label: "Competitor",
                    desc: "Pricing shifts, features & battlecards",
                  },
                  {
                    type: "own",
                    icon: "🏢",
                    label: "Own Site",
                    desc: "Regressions, copy drift & SEO traps",
                  },
                  {
                    type: "partner",
                    icon: "🤝",
                    label: "Tech Partner",
                    desc: "API limits, terms & partner pricing",
                  },
                  {
                    type: "market_signal",
                    icon: "📡",
                    label: "Market Signal",
                    desc: "VC-backed newcomers & threats",
                  },
                ].map((opt) => (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => setDomainType(opt.type as any)}
                    className={`flex flex-col items-start p-2 rounded-lg border text-left transition-all ${
                      domainType === opt.type
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "border-border bg-muted/40 hover:bg-muted"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <span>{opt.icon}</span>
                      <span>{opt.label}</span>
                    </div>
                    <span className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
                      {opt.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              disabled={isSubmitting}
            >
              ← Back
            </Button>
            <Button
              type="submit"
              disabled={
                isSubmitting || !selectedDomain || !nameInput || !industryInput
              }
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
      )}
    </DialogContent>
  );
}
