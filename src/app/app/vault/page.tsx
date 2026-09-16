"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Crown,
  Search,
  Globe,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  Activity,
  Calendar,
  Layers,
  CheckCircle2,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PaywallModal } from "@/components/vault/PaywallModal";
import { GlobalDomainItem, SEED_GLOBAL_DOMAINS } from "@/lib/vault/types";
import { format } from "date-fns";

export default function RadarVaultExplorer() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIndustry, setSelectedIndustry] = useState("All");
  const [domains, setDomains] = useState<GlobalDomainItem[]>(SEED_GLOBAL_DOMAINS);
  const [isLoading, setIsLoading] = useState(false);
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadDomains() {
      try {
        const res = await fetch("/api/vault/timeline");
        const data = await res.json();
        if (active && data.success && Array.isArray(data.data) && data.data.length > 0) {
          setDomains(data.data);
        }
      } catch (err) {
        console.warn("Failed to load vault domains:", err);
      }
    }
    loadDomains();
    return () => {
      active = false;
    };
  }, []);

  const industries = [
    "All",
    ...Array.from(new Set(domains.map((d) => d.industry).filter(Boolean))),
  ];

  const filteredDomains = domains.filter((d) => {
    const matchesSearch =
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.domain.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesIndustry =
      selectedIndustry === "All" || d.industry === selectedIndustry;
    return matchesSearch && matchesIndustry;
  });

  const totalChangesInVault = domains.reduce(
    (acc, d) => acc + (d.totalChangesCount || 0),
    0,
  );

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-xs font-mono font-semibold text-neutral-700 shadow-2xs dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-300 mb-2">
            <Crown className="h-3.5 w-3.5 text-amber-500" />
            <span>RADAR VAULT DIRECTORY</span>
          </div>
          <PageHeader
            title="Radar Vault Explorer"
            description="Our silent global crawler tracks 50+ leading companies 24/7. Search any domain to view historic pricing moves, landing redesigns, and AI dossiers."
          />
        </div>

        <Button
          onClick={() => setIsPaywallOpen(true)}
          className="rounded-lg border border-black bg-black px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 dark:bg-white dark:text-neutral-950 dark:border-white dark:hover:bg-neutral-100 shrink-0 self-start md:self-center"
        >
          <Crown className="mr-2 h-4 w-4 fill-current text-amber-400" />
          Upgrade to Vault Pro
        </Button>
      </div>

      {/* Hero Pro Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-neutral-200/80 bg-white p-6 md:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800">
        <div className="grid md:grid-cols-3 gap-6 items-center">
          <div className="md:col-span-2 space-y-2">
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900/50"
            >
              <Sparkles className="mr-1 h-3 w-3 text-purple-600 dark:text-purple-400" /> 1-Year Pre-Existing History
            </span>
            <h2 className="font-display text-xl md:text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
              Instant Competitive Timelines Before You Joined
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              When you track a competitor, your free history starts on that day.
              With Radar Vault, you unlock retroactive access up to 365 days of
              historical pricing adjustments, silent feature test runs, and
              positioning pivots.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-3 justify-center">
            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/80 dark:bg-neutral-900 dark:border-neutral-800">
              <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                Domains Monitored
              </div>
              <div className="font-display text-2xl font-semibold text-neutral-900 dark:text-neutral-100 mt-0.5">
                {isLoading ? "—" : domains.length}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/80 dark:bg-neutral-900 dark:border-neutral-800">
              <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                Historical Changes in Vault
              </div>
              <div className="font-display text-2xl font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                {isLoading ? "—" : totalChangesInVault}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Industry Filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search any tracked website (e.g. Stripe, Linear, Cloudflare, Vercel)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-11 bg-card/60 text-sm shadow-sm"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {industries.map((ind) => (
            <Button
              key={ind}
              variant={selectedIndustry === ind ? "default" : "outline"}
              size="sm"
              className="h-7 text-xs rounded-full"
              onClick={() => setSelectedIndustry(ind)}
            >
              {ind}
            </Button>
          ))}
        </div>
      </div>

      {/* Domain Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredDomains.map((dom) => (
          <Link
            key={dom.id}
            href={`/app/vault/${dom.domain}`}
            className="group block"
          >
            <Card className="h-full rounded-2xl border border-neutral-200/80 bg-white hover:border-neutral-300 hover:shadow-md transition-all duration-200 dark:bg-neutral-900/50 dark:border-neutral-800 flex flex-col justify-between overflow-hidden shadow-xs">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200/60 dark:border-neutral-700 flex items-center justify-center overflow-hidden shrink-0 group-hover:ring-2 group-hover:ring-neutral-200 dark:group-hover:ring-neutral-700 transition-all">
                      {dom.logoUrl ? (
                        <Image
                          src={dom.logoUrl}
                          alt={dom.name}
                          width={24}
                          height={24}
                          unoptimized
                          className="h-6 w-6 object-contain"
                        />
                      ) : (
                        <Globe className="h-5 w-5 text-neutral-500" />
                      )}
                    </div>
                    <div>
                      <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-neutral-700 dark:group-hover:text-neutral-300 transition-colors flex items-center gap-1.5">
                        {dom.name}
                      </CardTitle>
                      <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                        {dom.domain}
                      </span>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] capitalize border-neutral-200 dark:border-neutral-700">
                    {dom.industry}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="pt-0 space-y-3">
                <div className="flex items-center justify-between text-xs py-2 border-y border-neutral-100 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
                  <div className="flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-400" />
                    <span>
                      <strong className="text-neutral-900 dark:text-neutral-100">
                        {dom.totalChangesCount}
                      </strong>{" "}
                      changes logged
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-neutral-400" />
                    <span>
                      Since {format(new Date(dom.trackingSince), "MMM yyyy")}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    Explore Timeline <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                  <span
                    className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50"
                  >
                    ● 24/7 Tracked
                  </span>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {filteredDomains.length === 0 && !isLoading && (
        <div className="text-center py-16 border rounded-xl bg-card/40 space-y-3">
          <Globe className="h-10 w-10 text-muted-foreground mx-auto" />
          <h3 className="text-lg font-semibold">No tracked domains found</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            We couldn&apos;t find &quot;{searchQuery}&quot;. You can request
            this domain to be added to the global radar in the Admin panel.
          </p>
        </div>
      )}

      {/* Paywall Upgrade Modal */}
      <PaywallModal open={isPaywallOpen} onOpenChange={setIsPaywallOpen} />
    </div>
  );
}
