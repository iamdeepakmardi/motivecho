"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Crown,
  Zap,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Loader2,
  Sparkles,
  Receipt,
  Calendar,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface SubscriptionData {
  tier: "free" | "pro";
  status: string;
  dodoCustomerId: string | null;
  dodoSubscriptionId: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  vaultUnlockedUntil: string | null;
  isVaultUnlocked: boolean;
  competitorCount: number;
  maxCompetitorsLimit: number;
  hasCustomerPortal: boolean;
  proConfig: {
    basePriceUsd: number;
    discountPercentage: number;
    discountedPriceUsd: number;
  };
  recentTransactions: Array<{
    id: string;
    amount: string;
    currency: string;
    status: string;
    invoiceUrl?: string;
    createdAt: string;
  }>;
}

export function SubscriptionBillingCard() {
  const searchParams = useSearchParams();
  const [data, setData] = useState<SubscriptionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchSubscription() {
      try {
        const res = await fetch("/api/billing/subscription");
        const json = await res.json();
        if (active && json.success && json.data) {
          setData(json.data);
        }
      } catch (err) {
        console.warn("Failed loading subscription data:", err);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchSubscription();

    // Check for success redirect from Dodo Checkout
    if (searchParams.get("billing_success") === "true") {
      toast.success("Welcome to Pro Intelligence!", {
        description:
          "Your Dodo Payments subscription is active. All Pro features and 1-Year Radar Vault have been unlocked!",
        duration: 7000,
      });
    }

    return () => {
      active = false;
    };
  }, [searchParams]);

  const handleUpgrade = async () => {
    try {
      setActionLoading(true);
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          returnUrl: `${window.location.origin}/app/settings?billing_success=true`,
        }),
      });

      const json = await res.json();
      if (json.success && json.data?.checkoutUrl) {
        window.location.href = json.data.checkoutUrl;
      } else {
        toast.error(json.error || "Failed to launch Dodo checkout session");
      }
    } catch {
      toast.error("Network error while initiating payment");
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenPortal = async () => {
    try {
      setActionLoading(true);
      const res = await fetch("/api/billing/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const json = await res.json();
      if (json.success && json.data?.portalUrl) {
        window.location.href = json.data.portalUrl;
      } else {
        toast.error(json.error || "Unable to open customer portal");
      }
    } catch {
      toast.error("Network error while opening billing portal");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <Card className="border">
        <CardContent className="p-8 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const isPro = data?.tier === "pro";
  const quotaPercent = Math.min(
    Math.round(
      ((data?.competitorCount || 0) / (data?.maxCompetitorsLimit || 1)) * 100,
    ),
    100,
  );

  return (
    <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-xs overflow-hidden dark:bg-neutral-900/50 dark:border-neutral-800">
      <div className="border-b border-neutral-200/80 bg-neutral-50/50 p-6 dark:bg-neutral-900/80 dark:border-neutral-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-medium text-lg text-neutral-900 dark:text-neutral-100 tracking-tight">
                Subscription &amp; Billing
              </h3>
              {isPro ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-amber-500 text-white">
                  <Crown className="h-3 w-3 fill-current" />
                  PRO INTELLIGENCE
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-medium border border-neutral-200 bg-neutral-100 text-neutral-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                  FREE PLAN
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500 mt-1">
              Manage your team&apos;s workspace plan, competitor capacity, and
              payment methods.
            </p>
          </div>

          <div className="text-right">
            {isPro ? (
              <div className="text-xs text-neutral-500">
                <span className="font-semibold font-mono text-neutral-900 dark:text-neutral-100">
                  $39
                </span>{" "}
                / month (annual)
                <span className="ml-1 text-neutral-400 font-mono">
                  or $49/mo
                </span>
              </div>
            ) : (
              <div className="text-xs text-neutral-500">
                <span className="font-semibold font-mono text-neutral-900 dark:text-neutral-100">
                  $0.00
                </span>{" "}
                / forever
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Plan Status Banner */}
        {isPro ? (
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 dark:bg-emerald-950/20 dark:border-emerald-800/40">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Active Pro Subscription
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">
                {data?.cancelAtPeriodEnd
                  ? `Your subscription will end on ${data.currentPeriodEnd ? format(new Date(data.currentPeriodEnd), "PPP") : "the end of this billing cycle"}.`
                  : data?.currentPeriodEnd
                    ? `Next renewal billing date: ${format(new Date(data.currentPeriodEnd), "PPP")}.`
                    : "Active monthly subscription with full retroactive 365-day Radar Vault."}
              </p>
            </div>

            {data?.hasCustomerPortal && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenPortal}
                disabled={actionLoading}
                className="shrink-0 gap-1.5 rounded-lg border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-900 text-xs dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-800"
              >
                {actionLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ExternalLink className="h-3.5 w-3.5" />
                )}
                Customer Billing Portal
              </Button>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 dark:bg-amber-950/20 dark:border-amber-800/40">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Upgrade to Pro Intelligence
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">
                Unlock 25 competitor domains, hourly crawls, and 365 days of
                retroactive Radar Vault archives for{" "}
                <span className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                  $39/mo
                </span>{" "}
                annual (or $49/mo monthly).
              </p>
            </div>

            <Button
              size="sm"
              onClick={handleUpgrade}
              disabled={actionLoading}
              className="shrink-0 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 font-medium text-xs gap-1.5 dark:hover:ring-neutral-800"
            >
              {actionLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Crown className="h-3.5 w-3.5 fill-current text-amber-400" />
              )}
              Upgrade to Pro ($49/mo)
            </Button>
          </div>
        )}

        {/* Quota & Capacity Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-neutral-200/80 p-4 space-y-2.5 bg-neutral-50/50 dark:bg-neutral-900/50 dark:border-neutral-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-neutral-500 font-medium">
                Tracked Domains
              </span>
              <span className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                {data?.competitorCount || 0} / {data?.maxCompetitorsLimit || 2}
              </span>
            </div>
            <div className="w-full bg-neutral-200 dark:bg-neutral-800 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  quotaPercent > 90
                    ? "bg-red-500"
                    : "bg-neutral-900 dark:bg-neutral-100"
                }`}
                style={{ width: `${quotaPercent}%` }}
              />
            </div>
            <p className="text-[11px] font-mono text-neutral-500">
              {isPro ? "Pro quota: 25 domains" : "Free quota: 2 domains"}
            </p>
          </div>

          <div className="rounded-xl border border-neutral-200/80 p-4 space-y-1.5 bg-neutral-50/50 dark:bg-neutral-900/50 dark:border-neutral-800">
            <span className="text-xs text-neutral-500 font-medium">
              Monitoring Cadence
            </span>
            <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {isPro ? "Hourly Automated Crawls" : "Daily Automated Crawls"}
            </div>
            <p className="text-[11px] text-neutral-500">
              {isPro
                ? "High-priority Cloudflare edge crawler"
                : "Standard batch runner"}
            </p>
          </div>

          <div className="rounded-xl border border-neutral-200/80 p-4 space-y-1.5 bg-neutral-50/50 dark:bg-neutral-900/50 dark:border-neutral-800">
            <span className="text-xs text-neutral-500 font-medium">
              Radar Vault Access
            </span>
            <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
              {data?.isVaultUnlocked ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  365 Days Historical
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-amber-500" />
                  From Join Date Only
                </>
              )}
            </div>
            <p className="text-[11px] text-neutral-500">
              {data?.isVaultUnlocked
                ? "Full retroactive access unlocked"
                : "Upgrade to Pro for 1-year history"}
            </p>
          </div>
        </div>

        {/* Invoices & Receipts */}
        {data?.recentTransactions && data.recentTransactions.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-neutral-200/80 dark:border-neutral-800">
            <h4 className="text-xs font-mono font-medium uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
              <Receipt className="h-3.5 w-3.5" /> Recent Invoices
            </h4>
            <div className="rounded-xl border border-neutral-200/80 divide-y divide-neutral-100 text-xs dark:border-neutral-800 dark:divide-neutral-800 overflow-hidden">
              {data.recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3.5 flex items-center justify-between hover:bg-neutral-50/60 dark:hover:bg-neutral-900/60 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Calendar className="h-3.5 w-3.5 text-neutral-400" />
                    <div>
                      <div className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                        ${tx.amount} {tx.currency}
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        {format(new Date(tx.createdAt), "MMM d, yyyy")}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md font-mono text-[10px] uppercase border border-neutral-200 bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400 dark:border-neutral-700">
                      {tx.status}
                    </span>
                    {tx.invoiceUrl && (
                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs gap-1 rounded-lg text-neutral-600 hover:text-neutral-900"
                      >
                        <a
                          href={tx.invoiceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          PDF <ExternalLink className="h-3 w-3" />
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="bg-neutral-50/50 border-t border-neutral-200/80 p-4 flex flex-col sm:flex-row items-center justify-between text-xs text-neutral-500 gap-2 dark:bg-neutral-900/80 dark:border-neutral-800">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span>
            Payments processed securely via Dodo Payments (Merchant of Record).
          </span>
        </div>
        <div>Taxes &amp; global compliance automatically handled.</div>
      </div>
    </div>
  );
}
