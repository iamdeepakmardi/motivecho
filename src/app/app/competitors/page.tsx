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
import { Plus, Search, ExternalLink, Globe, Compass } from "lucide-react";
import { format } from "date-fns";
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
  const { competitors, competitorPages, addCompetitor } = useAppStore();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  const filteredCompetitors = competitors.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.industry.toLowerCase().includes(search.toLowerCase()) ||
      c.domain.toLowerCase().includes(search.toLowerCase()),
  );

  const handleAdd = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;
    const rawDomain = formData.get("domain") as string;
    const industry = formData.get("industry") as string;
    const cleanDomain = rawDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/.*$/, "");

    try {
      const res = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, domain: cleanDomain, industry }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        addCompetitor(data.data);
      }
    } catch (err) {
      console.warn("API add failed, updating store directly:", err);
      addCompetitor({
        id: `comp-new-${Date.now()}`,
        name,
        domain: cleanDomain,
        industry,
        monitoringFrequency: "daily",
        status: "active",
        riskScore: 50,
        changesCount: 0,
        highImpactChangesCount: 0,
        lastChangeAt: new Date().toISOString(),
        currentHeadline: "Monitoring initialized...",
        currentPositioning: "Waiting for first scan",
        currentPricingSummary: "Waiting for first scan",
        featureCategories: [],
      });
    }

    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Competitors"
        description="Manage tracked companies, discover sitemap routes, and monitor changes across all pages."
        action={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>
              <Plus className="mr-2 h-4 w-4" />
              Add Competitor
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Competitor</DialogTitle>
                <DialogDescription>
                  Enter the domain of the competitor you want to monitor. We
                  will automatically discover their sitemap and baseline routes.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAdd} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Company Name</Label>
                  <Input
                    id="name"
                    name="name"
                    required
                    placeholder="e.g. Stripe, Linear"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="domain">Domain</Label>
                  <Input
                    id="domain"
                    name="domain"
                    required
                    placeholder="stripe.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="industry">Industry</Label>
                  <Input
                    id="industry"
                    name="industry"
                    required
                    placeholder="e.g. Fintech, Developer Tools"
                  />
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Start Monitoring</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="flex items-center gap-4 bg-card p-4 border rounded-lg">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search competitors or domains..."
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
                          <Link
                            href={`/app/competitors/${comp.id}`}
                            className="font-medium hover:underline"
                          >
                            {comp.name}
                          </Link>
                          <div className="text-xs text-muted-foreground flex items-center gap-1">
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
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/app/competitors/${comp.id}`}>
                          <Compass className="h-3.5 w-3.5 mr-1" /> View Hub
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
