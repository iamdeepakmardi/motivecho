import { notFound } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { AppHeader } from "@/components/dashboard/AppHeader";
import {
  ArrowLeft,
  ExternalLink,
  Flame,
  Globe,
  Plus,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function VaultDomainProfilePage({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const authUser = await getAuthenticatedUser();
  if (!authUser) return null;

  const { domain: rawDomainParam } = await params;
  const canonical = decodeURIComponent(rawDomainParam).toLowerCase();

  const domain = await prisma.domain.findUnique({
    where: { canonicalDomain: canonical },
    include: {
      pages: {
        include: {
          snapshots: {
            take: 3,
            orderBy: { createdAt: "desc" },
          },
        },
      },
      changes: {
        orderBy: { detectedAt: "desc" },
        take: 20,
      },
      trackedBy: {
        where: { userId: authUser.id, removedAt: null },
      },
    },
  });

  if (!domain) {
    notFound();
  }

  const isAlreadyTracking = domain.trackedBy.length > 0;

  return (
    <>
      <AppHeader title={`Vault: ${domain.name}`} />

      <main className="p-6 sm:p-8 space-y-8 max-w-5xl">
        <Link
          href="/app/vault"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Radar Vault</span>
        </Link>

        {/* Profile Card */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-neutral-900 text-white font-bold text-lg flex items-center justify-center uppercase">
                {domain.name.charAt(0)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display font-bold text-xl text-neutral-900">
                    {domain.name}
                  </h2>
                  <a
                    href={`https://${domain.canonicalDomain}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-neutral-400 hover:text-neutral-600"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
                <p className="text-xs font-mono text-neutral-500 mt-0.5">
                  {domain.canonicalDomain}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {isAlreadyTracking ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
                  Already in your radar
                </span>
              ) : (
                <Link
                  href="/app/competitors"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-black bg-black px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 transition-all"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Track with Instant Backfill</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Vault Pages */}
        <div className="space-y-3">
          <h3 className="font-display font-bold text-base text-neutral-900 flex items-center gap-2">
            <Globe className="h-4 w-4 text-neutral-600" />
            <span>Monitored Pages in Vault ({domain.pages.length})</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {domain.pages.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-neutral-200/80 bg-white p-4 shadow-2xs space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-900 uppercase bg-neutral-100 px-2 py-0.5 rounded">
                    {p.pageType}
                  </span>
                  <span className="text-neutral-400 font-mono">
                    {p.snapshots.length} snapshots
                  </span>
                </div>
                <p className="text-xs font-mono text-neutral-600 truncate">
                  {p.url}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Vault Historical Changes */}
        <div className="space-y-4">
          <h3 className="font-display font-bold text-base text-neutral-900 flex items-center gap-2">
            <Flame className="h-4 w-4 text-neutral-600" />
            <span>Historical Changes in Vault ({domain.changes.length})</span>
          </h3>

          {domain.changes.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500">
              No historical changes recorded for this domain yet.
            </div>
          ) : (
            <div className="space-y-3">
              {domain.changes.map((change) => (
                <div
                  key={change.id}
                  className="rounded-xl border border-neutral-200/80 bg-white p-5 shadow-2xs space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold uppercase text-neutral-500">
                      {change.category}
                    </span>
                    <span className="text-neutral-400">
                      {formatDate(change.detectedAt)}
                    </span>
                  </div>
                  <h4 className="font-semibold text-sm text-neutral-900">
                    {isAlreadyTracking
                      ? change.title
                      : `Commercial Surface Modification Detected (${change.category.toUpperCase()})`}
                  </h4>
                  <p className="text-xs text-neutral-600 line-clamp-2">
                    {isAlreadyTracking
                      ? change.diffSummary || "Webpage modifications captured."
                      : "Strategic motives, detailed modifications, and visual diff analysis are restricted to active trackers."}
                  </p>
                  <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                    {isAlreadyTracking ? (
                      <Link
                        href={`/app/changes/${change.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-neutral-900 hover:text-purple-700 transition-colors ml-auto"
                      >
                        <span>Inspect Change</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 w-full">
                        <span className="text-[11px] text-neutral-500">
                          Track {domain.name} to inspect full diff & AI motive
                          decoding
                        </span>
                        <Link
                          href="/app/competitors"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-purple-700 hover:text-purple-900 transition-colors shrink-0"
                        >
                          <span>Track Competitor</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
