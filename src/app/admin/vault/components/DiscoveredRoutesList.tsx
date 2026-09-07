"use client";

import { useState } from "react";
import {
  Globe,
  RefreshCw,
  Trash2,
  Plus,
  ExternalLink,
  FileCode,
  Compass,
  CheckCircle2,
  Clock,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GlobalDomainPageItem } from "@/lib/services/vault";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

interface DiscoveredRoutesListProps {
  domain: string;
  pages: GlobalDomainPageItem[];
  onRefresh: () => void;
}

export function DiscoveredRoutesList({
  domain,
  pages,
  onRefresh,
}: DiscoveredRoutesListProps) {
  const [crawlingPath, setCrawlingPath] = useState<string | null>(null);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newPath, setNewPath] = useState("");
  const [newPageType, setNewPageType] = useState("other");
  const [isAdding, setIsAdding] = useState(false);

  const handleCrawlPage = async (page: GlobalDomainPageItem) => {
    setCrawlingPath(page.path);
    toast.info(`Crawling ${page.path} on ${domain}...`);
    try {
      const res = await fetch(
        `/api/admin/vault/domains/${encodeURIComponent(domain)}/sync`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            path: page.path,
            url: page.url,
            pageType: page.pageType,
          }),
        },
      );
      const json = await res.json();
      if (json.success) {
        toast.success(`Crawl complete for ${page.path}`, {
          description: json.message || "Recorded snapshot to Vault",
        });
        onRefresh();
      } else {
        toast.error("Crawl failed", { description: json.error });
      }
    } catch {
      toast.error("Network error executing crawl");
    } finally {
      setCrawlingPath(null);
    }
  };

  const handleAddRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPath) return;

    setIsAdding(true);
    try {
      const res = await fetch(
        `/api/admin/vault/domains/${encodeURIComponent(domain)}/pages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            path: newPath.startsWith("/") ? newPath : `/${newPath}`,
            pageType: newPageType,
          }),
        },
      );
      const json = await res.json();
      if (json.success) {
        toast.success(`Added route ${newPath}`);
        setNewPath("");
        setAddDialogOpen(false);
        onRefresh();
      } else {
        toast.error("Failed to add route", { description: json.error });
      }
    } catch {
      toast.error("Error adding route");
    } finally {
      setIsAdding(false);
    }
  };

  const handleDeleteRoute = async (pageId: string, path: string) => {
    if (!confirm(`Remove route ${path} from tracking?`)) return;

    try {
      const res = await fetch(
        `/api/admin/vault/domains/${encodeURIComponent(domain)}/pages?pageId=${encodeURIComponent(pageId)}`,
        { method: "DELETE" },
      );
      const json = await res.json();
      if (json.success) {
        toast.success(`Removed route ${path}`);
        onRefresh();
      } else {
        toast.error("Failed to delete route", { description: json.error });
      }
    } catch {
      toast.error("Error deleting route");
    }
  };

  const getSourceBadge = (source: string) => {
    if (source === "sitemap") {
      return (
        <Badge
          variant="secondary"
          className="text-[10px] gap-1 bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
        >
          <FileCode className="h-3 w-3" />
          site.xml / sitemap
        </Badge>
      );
    }
    if (source === "navigation") {
      return (
        <Badge
          variant="outline"
          className="text-[10px] gap-1 text-blue-500 border-blue-500/20"
        >
          <Compass className="h-3 w-3" />
          nav-link
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="text-[10px] text-muted-foreground">
        manual
      </Badge>
    );
  };

  const getPageTypeBadge = (type: string) => {
    const map: Record<string, string> = {
      pricing: "bg-purple-500/10 text-purple-600 border-purple-500/20",
      changelog: "bg-blue-500/10 text-blue-600 border-blue-500/20",
      features: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
      homepage: "bg-amber-500/10 text-amber-600 border-amber-500/20",
      docs: "bg-sky-500/10 text-sky-600 border-sky-500/20",
    };
    return (
      <Badge
        variant="outline"
        className={`text-[10px] uppercase font-mono tracking-wider ${map[type] || "text-muted-foreground"}`}
      >
        {type}
      </Badge>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold flex items-center gap-1.5">
            <Globe className="h-4 w-4 text-primary" />
            Tracked Pages &amp; Discovered Sitemaps ({pages.length})
          </h4>
          <p className="text-xs text-muted-foreground">
            Routes discovered from site.xml / sitemap.xml and monitored by
            Radar Vault.
          </p>
        </div>

        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogTrigger
            render={
              <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" />
            }
          >
            <Plus className="h-3.5 w-3.5" />
            Add Route
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Monitored Route</DialogTitle>
              <DialogDescription>
                Track an explicit path under {domain} (e.g. /pricing, /enterprise).
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddRoute} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="route-path">URL Path</Label>
                <Input
                  id="route-path"
                  placeholder="/pricing or /whats-new"
                  value={newPath}
                  onChange={(e) => setNewPath(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="route-type">Page Category</Label>
                <Select value={newPageType} onValueChange={(val) => setNewPageType(val || "other")}>
                  <SelectTrigger id="route-type">
                    <SelectValue placeholder="Select page type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="homepage">Homepage</SelectItem>
                    <SelectItem value="pricing">Pricing</SelectItem>
                    <SelectItem value="features">Features</SelectItem>
                    <SelectItem value="changelog">Changelog / Releases</SelectItem>
                    <SelectItem value="docs">Documentation</SelectItem>
                    <SelectItem value="landing-page">Landing Page</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAddDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isAdding || !newPath}>
                  {isAdding ? "Adding..." : "Add to Monitoring"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-md border bg-card/60 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 text-xs">
              <TableHead>Path &amp; URL</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Discovery Source</TableHead>
              <TableHead>Last Crawled</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pages.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center py-8 text-xs text-muted-foreground"
                >
                  No specific routes registered yet. Scan site.xml to discover pages.
                </TableCell>
              </TableRow>
            ) : (
              pages.map((page) => {
                const isCrawling = crawlingPath === page.path;
                return (
                  <TableRow key={page.id} className="text-xs hover:bg-muted/30">
                    <TableCell>
                      <div className="flex items-center gap-1.5 font-mono text-[11px]">
                        <span className="font-semibold text-foreground">
                          {page.path}
                        </span>
                        <a
                          href={page.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-muted-foreground hover:text-primary transition-colors inline-flex items-center"
                          title="Open live URL"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                      {page.lastSnapshotHash && (
                        <div className="text-[10px] text-muted-foreground font-mono truncate max-w-[200px]">
                          Hash: {page.lastSnapshotHash.slice(0, 16)}...
                        </div>
                      )}
                    </TableCell>

                    <TableCell>{getPageTypeBadge(page.pageType)}</TableCell>

                    <TableCell>{getSourceBadge(page.discoveredVia)}</TableCell>

                    <TableCell className="text-muted-foreground">
                      {page.lastCrawledAt ? (
                        <div className="flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                          <span>
                            {formatDistanceToNow(new Date(page.lastCrawledAt), {
                              addSuffix: true,
                            })}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 text-amber-500">
                          <Clock className="h-3 w-3 shrink-0" />
                          <span>Pending crawl</span>
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="text-right space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-[11px]"
                        onClick={() => handleCrawlPage(page)}
                        disabled={isCrawling}
                        title="Trigger immediate live crawl for this route"
                      >
                        {isCrawling ? (
                          <Loader2 className="h-3 w-3 animate-spin text-primary mr-1" />
                        ) : (
                          <RefreshCw className="h-3 w-3 mr-1" />
                        )}
                        Sync
                      </Button>

                      {page.path !== "/" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDeleteRoute(page.id, page.path)}
                          title="Remove route"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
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
