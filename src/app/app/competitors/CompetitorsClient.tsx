"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/dashboard/AppHeader";
import { AddCompetitorModal } from "@/components/dashboard/AddCompetitorModal";
import {
  Users,
  ExternalLink,
  Trash2,
  Clock,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Camera,
  ChevronRight,
} from "lucide-react";
import { formatDate, formatRelativeTime } from "@/lib/utils";
import { toast } from "sonner";

interface CompetitorsProps {
  trackedDomains: Array<{
    id: string;
    domainId: string;
    addedAt: Date;
    trackedPageTypes: any;
    domain: {
      id: string;
      canonicalDomain: string;
      name: string;
      crawlStatus: string;
      lastCrawledAt: Date | null;
      pages: Array<{
        id: string;
        url: string;
        pageType: string;
        crawlFrequency: number;
        lastCrawlStatus: string;
        lastCrawledAt: Date | null;
      }>;
      _count: {
        changes: number;
      };
    };
  }>;
}

export function CompetitorsClient({ trackedDomains }: CompetitorsProps) {
  const router = useRouter();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [untrackingId, setUntrackingId] = useState<string | null>(null);

  const handleUntrack = async (domainId: string, name: string) => {
    if (!confirm(`Are you sure you want to stop monitoring ${name}?`)) {
      return;
    }

    setUntrackingId(domainId);
    try {
      const res = await fetch(`/api/domains/${domainId}/untrack`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to untrack");
      }
      toast.success(`Removed ${name} from your radar.`);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to untrack domain");
    } finally {
      setUntrackingId(null);
    }
  };

  return (
    <>
      <AppHeader
        title="Monitored Competitors"
        onOpenAddModal={() => setIsAddModalOpen(true)}
      />

      <main className="p-6 sm:p-8 space-y-6 max-w-6xl">
        {trackedDomains.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600 mb-4">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="font-display text-lg font-bold text-neutral-900">
              No competitors added yet
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-neutral-600 max-w-sm mx-auto">
              Add any competitor domain to start autonomous monitoring.
            </p>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="mt-6 inline-flex items-center gap-1.5 rounded-lg border border-black bg-black px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 transition-all cursor-pointer"
            >
              <span>Add Competitor</span>
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden shadow-2xs">
            <div className="divide-y divide-neutral-100">
              {trackedDomains.map(({ domain, id: trackedId, addedAt }) => {
                const isUntracking = untrackingId === domain.id;

                return (
                  <div
                    key={trackedId}
                    className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-neutral-50/50 transition-colors"
                  >
                    <div className="flex items-start gap-4">
                      <div className="h-10 w-10 rounded-xl bg-neutral-900 text-white font-bold text-sm flex items-center justify-center uppercase shrink-0">
                        {domain.name.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/app/competitors/${domain.id}`}
                            className="font-display font-bold text-base text-neutral-900 hover:underline"
                          >
                            {domain.name}
                          </Link>
                          <a
                            href={`https://${domain.canonicalDomain}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-neutral-400 hover:text-neutral-600"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                        <p className="text-xs font-mono text-neutral-500 mt-0.5">
                          {domain.canonicalDomain}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {(() => {
                            const typeCounts = domain.pages.reduce(
                              (acc: Record<string, number>, p) => {
                                const label = p.pageType
                                  .replace("_hub", "")
                                  .replace("_leaf", "");
                                acc[label] = (acc[label] || 0) + 1;
                                return acc;
                              },
                              {},
                            );

                            return (
                              <>
                                <span className="text-[11px] font-semibold text-neutral-400 mr-1">
                                  {domain.pages.length}{" "}
                                  {domain.pages.length === 1
                                    ? "surface"
                                    : "surfaces"}
                                  :
                                </span>
                                {Object.entries(typeCounts).map(
                                  ([type, count]) => (
                                    <span
                                      key={type}
                                      className="inline-flex items-center gap-1 text-[11px] font-medium bg-neutral-100 text-neutral-800 px-2 py-0.5 rounded-md border border-neutral-200/60 capitalize"
                                    >
                                      <span>{type}</span>
                                      {count > 1 && (
                                        <span className="text-[10px] font-mono text-neutral-500 font-bold">
                                          ({count})
                                        </span>
                                      )}
                                    </span>
                                  ),
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-6 pt-2 sm:pt-0 border-t sm:border-t-0 border-neutral-100 text-xs">
                      <div className="text-right">
                        <span className="text-neutral-400 block text-[11px]">
                          Changes:
                        </span>
                        <span className="font-semibold text-neutral-900">
                          {domain._count.changes} recorded
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-neutral-400 block text-[11px]">
                          Last Crawl:
                        </span>
                        <span className="text-neutral-700 font-medium">
                          {formatRelativeTime(domain.lastCrawledAt)}
                        </span>
                      </div>

                      <Link
                        href={`/app/competitors/${domain.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 bg-neutral-100 hover:bg-neutral-200 px-3 py-1.5 rounded-lg transition-all"
                      >
                        <Camera className="h-3.5 w-3.5 text-neutral-600" />
                        <span>View Snapshots</span>
                        <ChevronRight className="h-3 w-3 text-neutral-400" />
                      </Link>

                      <button
                        onClick={() => handleUntrack(domain.id, domain.name)}
                        disabled={isUntracking}
                        title="Untrack competitor"
                        className="p-2 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      >
                        {isUntracking ? (
                          <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <AddCompetitorModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />
    </>
  );
}
