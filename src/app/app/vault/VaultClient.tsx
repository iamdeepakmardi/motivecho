"use client";

import { useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/dashboard/AppHeader";
import {
  Globe,
  Search,
  ArrowRight,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { formatDate } from "@/lib/utils";

interface VaultProps {
  domains: Array<{
    id: string;
    canonicalDomain: string;
    name: string;
    crawlStatus: string;
    firstSeenAt: Date;
    _count: {
      pages: number;
      changes: number;
    };
  }>;
}

export function VaultClient({ domains }: VaultProps) {
  const [search, setSearch] = useState("");

  const filtered = domains.filter(
    (d) =>
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.canonicalDomain.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <>
      <AppHeader title="Radar Vault — Global Competitor Directory" />

      <main className="p-6 sm:p-8 space-y-6 max-w-5xl">
        {/* Banner */}
        <div className="rounded-2xl border border-purple-200 bg-purple-50/50 p-6 shadow-2xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-purple-900 uppercase tracking-wider">
            <Sparkles className="h-4 w-4 text-purple-600" />
            <span>Shared Intelligence Vault</span>
          </div>
          <h2 className="font-display font-bold text-lg text-neutral-900">
            Browse globally monitored domains with instant historical backfill.
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600 max-w-2xl leading-relaxed">
            Every competitor crawled by any Motivecho radar is indexed here.
            Adding a domain from the Vault instantly unlocks months of
            historical changes and snapshots.
          </p>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by company name or domain (e.g. stripe, notion, linear)..."
            className="w-full rounded-xl border border-neutral-200 bg-white pl-10 pr-4 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-4 focus:ring-neutral-100 transition-all shadow-2xs"
          />
        </div>

        {/* Directory Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-12 text-center text-xs text-neutral-500">
            No domains found matching &ldquo;{search}&rdquo;. You can add any
            custom domain from the Competitors tab.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filtered.map((d) => (
              <div
                key={d.id}
                className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="h-10 w-10 rounded-xl bg-neutral-900 text-white font-bold text-sm flex items-center justify-center uppercase">
                      {d.name.charAt(0)}
                    </div>
                    <span className="text-[11px] font-mono text-neutral-400">
                      Since {formatDate(d.firstSeenAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-base text-neutral-900">
                      {d.name}
                    </h3>
                    <a
                      href={`https://${d.canonicalDomain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-neutral-400 hover:text-neutral-600"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                  <p className="text-xs font-mono text-neutral-500 mt-0.5">
                    {d.canonicalDomain}
                  </p>

                  <div className="mt-4 flex items-center gap-4 text-xs text-neutral-600">
                    <span>
                      <strong>{d._count.pages}</strong> monitored surfaces
                    </span>
                    <span>&bull;</span>
                    <span>
                      <strong>{d._count.changes}</strong> detected changes
                    </span>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-neutral-100 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full capitalize">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {d.crawlStatus}
                  </span>
                  <Link
                    href={`/app/vault/${d.canonicalDomain}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-neutral-900 hover:text-purple-700 transition-colors"
                  >
                    <span>Inspect Vault</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
