import { notFound } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { AppHeader } from "@/components/dashboard/AppHeader";
import {
  ExternalLink,
  ArrowLeft,
  Calendar,
  Globe,
  Flame,
  Camera,
  ArrowRight,
} from "lucide-react";
import { formatDate, formatRelativeTime } from "@/lib/utils";
import { CompetitorSurfacesView } from "@/components/dashboard/CompetitorSurfacesView";
import { CompetitorAlertRulesCard } from "@/components/dashboard/CompetitorAlertRulesCard";
import { getCompetitorSurfacesDetail } from "@/lib/services/pages";

export const dynamic = "force-dynamic";

export default async function CompetitorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const authUser = await getAuthenticatedUser();
  if (!authUser) return null;

  const { id: domainId } = await params;

  let surfacesDetail;
  try {
    surfacesDetail = await getCompetitorSurfacesDetail(domainId, authUser.id);
  } catch {
    notFound();
  }

  const {
    domain,
    tracking,
    activePages,
    catalogPages,
    catalogCount,
    maxSurfacesAllowed,
  } = surfacesDetail;

  const activePageIds = activePages.map((p) => p.id);
  const changes = await prisma.change.findMany({
    where: {
      domainId,
      ...(activePageIds.length > 0 ? { pageId: { in: activePageIds } } : {}),
    },
    orderBy: { detectedAt: "desc" },
    take: 20,
    include: {
      userAnalyses: {
        where: { userId: authUser.id },
      },
    },
  });

  return (
    <>
      <AppHeader title={domain.name} />

      <main className="p-6 sm:p-8 space-y-8 max-w-5xl">
        <Link
          href="/app/competitors"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to competitors</span>
        </Link>

        {/* Domain Overview Card */}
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

            <div className="flex items-center gap-4 text-xs text-neutral-500">
              <div className="text-left sm:text-right">
                <span className="text-neutral-400 block text-[11px]">
                  Vault Profile:
                </span>
                <span className="font-semibold text-neutral-800">
                  Tracked since {formatDate(domain.firstSeenAt)}
                </span>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-neutral-400 block text-[11px]">
                  Status:
                </span>
                <span className="inline-flex items-center gap-1 font-medium capitalize text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full text-[11px]">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {domain.crawlStatus}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Feature Radar & AI Alert Rules */}
        <CompetitorAlertRulesCard
          domainId={domain.id}
          domainName={domain.name}
          initialPrompt={tracking?.relevancePrompt}
          initialThreshold={tracking?.relevanceThreshold ?? 70}
        />

        {/* Monitored Pages & Snapshots */}
        <CompetitorSurfacesView
          domainId={domain.id}
          domainName={domain.name}
          activePages={activePages}
          catalogPages={catalogPages}
          catalogCount={catalogCount}
          maxSurfacesAllowed={maxSurfacesAllowed}
        />

        {/* Historical Changes Timeline */}
        <div className="space-y-4">
          <h3 className="font-display font-bold text-base text-neutral-900 flex items-center gap-2">
            <Flame className="h-4 w-4 text-neutral-600" />
            <span>Detected Strategic Changes ({changes.length})</span>
          </h3>

          {changes.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500">
              No changes detected for this competitor yet. Our crawler is
              actively scanning.
            </div>
          ) : (
            <div className="space-y-3">
              {changes.map((change) => {
                const analysis = change.userAnalyses[0];
                return (
                  <div
                    key={change.id}
                    className="rounded-xl border border-neutral-200/80 bg-white p-5 shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-semibold uppercase text-neutral-600">
                          {change.category}
                        </span>
                        <span className="text-neutral-300">&bull;</span>
                        <span className="text-xs text-neutral-400">
                          {formatDate(change.detectedAt)}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-neutral-700 capitalize">
                        {change.impact} Impact
                      </span>
                    </div>

                    <h4 className="font-semibold text-sm text-neutral-900">
                      {change.title}
                    </h4>

                    {analysis?.motiveDecoded && (
                      <div className="rounded-lg bg-purple-50/50 border border-purple-100 p-3 text-xs text-neutral-800">
                        <span className="font-bold text-purple-900 block text-[10px] uppercase mb-1">
                          🧠 Decoded Motive
                        </span>
                        <p className="line-clamp-2">{analysis.motiveDecoded}</p>
                      </div>
                    )}

                    <div className="pt-2 border-t border-neutral-100 flex items-center justify-end">
                      <Link
                        href={`/app/changes/${change.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-neutral-900 hover:text-purple-700 transition-colors"
                      >
                        <span>View Battlecard & Diff</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
