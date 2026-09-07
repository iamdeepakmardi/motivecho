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
    <Card className="border shadow-sm overflow-hidden">
      <CardHeader className="border-b bg-muted/10 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-lg">Subscription &amp; Billing</CardTitle>
              {isPro ? (
                <Badge className="bg-amber-500 text-white font-semibold text-xs gap-1 border-none">
                  <Crown className="h-3 w-3 fill-current" />
                  PRO INTELLIGENCE
                </Badge>
              ) : (
                <Badge variant="outline" className="text-xs">
                  FREE PLAN
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs mt-1">
              Manage your team&apos;s workspace plan, competitor capacity, and payment methods.
            </CardDescription>
          </div>

          <div className="text-right">
            {isPro ? (
              <div className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">$24.50</span> / month
                <span className="ml-1 line-through text-muted-foreground">$49</span>
              </div>
            ) : (
              <div className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">$0.00</span> / forever
              </div>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-6">
        {/* Plan Status Banner */}
        {isPro ? (
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                <CheckCircle2 className="h-4 w-4" />
                Active Pro Subscription (50% Launch Discount)
              </div>
              <p className="text-xs text-muted-foreground">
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
                className="shrink-0 gap-1.5"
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
          <div className="rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-primary/5 to-transparent p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Upgrade to Pro Intelligence — 50% OFF Limited Offer
              </div>
              <p className="text-xs text-muted-foreground">
                Unlock 15 competitor domains, hourly crawls, pixel-perfect visual diffs, and 365 days of retroactive Radar Vault archives for only{" "}
                <span className="font-bold text-foreground">$24.50/mo</span> (regular $49/mo).
              </p>
            </div>

            <Button
              size="sm"
              onClick={handleUpgrade}
              disabled={actionLoading}
              className="shrink-0 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-semibold shadow-md shadow-amber-500/20 gap-1.5"
            >
              {actionLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Crown className="h-3.5 w-3.5 fill-current" />
              )}
              Upgrade Now ($24.50/mo)
            </Button>
          </div>
        )}

        {/* Quota & Capacity Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg border p-3.5 space-y-2 bg-muted/20">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground font-medium">Tracked Domains</span>
              <span className="font-mono font-bold">
                {data?.competitorCount || 0} / {data?.maxCompetitorsLimit || 3}
              </span>
            </div>
            <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  quotaPercent > 90 ? "bg-red-500" : "bg-primary"
                }`}
                style={{ width: `${quotaPercent}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {isPro ? "Pro quota: 15 domains" : "Free quota: 3 domains"}
            </p>
          </div>

          <div className="rounded-lg border p-3.5 space-y-1 bg-muted/20">
            <span className="text-xs text-muted-foreground font-medium">Monitoring Cadence</span>
            <div className="text-sm font-semibold text-foreground">
              {isPro ? "Hourly Automated Crawls" : "Daily Automated Crawls"}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {isPro ? "High-priority edge crawler" : "Standard batch crawler"}
            </p>
          </div>

          <div className="rounded-lg border p-3.5 space-y-1 bg-muted/20">
            <span className="text-xs text-muted-foreground font-medium">Radar Vault Access</span>
            <div className="text-sm font-semibold text-foreground flex items-center gap-1.5">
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
            <p className="text-[11px] text-muted-foreground">
              {data?.isVaultUnlocked
                ? "Full retroactive access unlocked"
                : "Upgrade to Pro for 1-year history"}
            </p>
          </div>
        </div>

        {/* Invoices & Receipts */}
        {data?.recentTransactions && data.recentTransactions.length > 0 && (
          <div className="space-y-3 pt-2 border-t">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Receipt className="h-3.5 w-3.5" /> Recent Invoices
            </h4>
            <div className="rounded-lg border divide-y text-xs">
              {data.recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3 flex items-center justify-between hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                    <div>
                      <div className="font-mono font-medium">
                        ${tx.amount} {tx.currency}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {format(new Date(tx.createdAt), "MMM d, yyyy")}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {tx.status}
                    </Badge>
                    {tx.invoiceUrl && (
                      <Button asChild variant="ghost" size="sm" className="h-7 text-xs gap-1">
                        <a href={tx.invoiceUrl} target="_blank" rel="noreferrer">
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
      </CardContent>

      <CardFooter className="bg-muted/10 border-t p-4 flex flex-col sm:flex-row items-center justify-between text-xs text-muted-foreground gap-2">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span>Payments processed securely via Dodo Payments (Merchant of Record).</span>
        </div>
        <div>Taxes &amp; global compliance automatically handled.</div>
      </CardFooter>
    </Card>
  );
}
