"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Check,
  Sparkles,
  Zap,
  ShieldCheck,
  Crown,
  Loader2,
  HelpCircle,
} from "lucide-react";
import { toast } from "sonner";
import { PRO_PLAN_CONFIG } from "@/lib/payments/dodo";

export function PricingTable() {
  const router = useRouter();
  const [loadingCheckout, setLoadingCheckout] = useState(false);

  const handleProCheckout = async () => {
    try {
      setLoadingCheckout(true);
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const json = await res.json();
      if (res.status === 401) {
        // Not logged in -> forward to signup with plan intention
        router.push("/signup?plan=pro");
        return;
      }

      if (json.success && json.data?.checkoutUrl) {
        window.location.href = json.data.checkoutUrl;
      } else {
        toast.error(json.error || "Failed to initialize checkout session");
      }
    } catch {
      toast.error("Network error while connecting to payment gateway");
    } finally {
      setLoadingCheckout(false);
    }
  };

  return (
    <div className="space-y-16">
      <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto items-stretch">
        {/* FREE PLAN */}
        <Card className="flex flex-col border-border shadow-sm hover:border-border/80 transition-all">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between mb-1">
              <CardTitle className="text-xl font-bold">Free Plan</CardTitle>
              <Badge variant="outline" className="text-xs">
                Free Forever
              </Badge>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-4xl font-extrabold tracking-tight">$0</span>
              <span className="text-xs text-muted-foreground font-medium">
                /forever
              </span>
            </div>
            <CardDescription className="text-xs mt-2 leading-relaxed">
              Essential competitor tracking for founders, solo makers, and agile product managers.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 space-y-3 pt-2">
            <div className="text-xs font-semibold text-foreground uppercase tracking-wider mb-2">
              What&apos;s Included:
            </div>
            <div className="space-y-2.5">
              {[
                "Up to 3 Competitor Domains",
                "Daily Automated Crawls",
                "Text & Headline Diff Tracking",
                "Email Change Alerts",
                "Active Monitoring Timeline",
                "Community Discord Strategy Access",
              ].map((feat, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 text-xs text-muted-foreground"
                >
                  <Check className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span className="leading-snug">{feat}</span>
                </div>
              ))}
            </div>
          </CardContent>

          <CardFooter className="pt-4 border-t">
            <Button asChild className="w-full font-medium" variant="outline">
              <Link href="/signup">Start Free</Link>
            </Button>
          </CardFooter>
        </Card>

        {/* PRO PLAN */}
        <Card className="flex flex-col relative border-primary shadow-xl shadow-primary/10 ring-2 ring-primary bg-gradient-to-b from-card to-primary/[0.02] transition-all">
          {/* Top Badge */}
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex gap-1.5">
            <Badge className="bg-primary text-primary-foreground font-semibold text-xs px-3 py-0.5 shadow-sm gap-1">
              <Sparkles className="h-3 w-3" /> Most Popular
            </Badge>
            <Badge className="bg-amber-500 text-white font-semibold text-xs px-2.5 py-0.5 shadow-sm gap-1 border-none">
              50% OFF PROMO
            </Badge>
          </div>

          <CardHeader className="pb-4 pt-6">
            <div className="flex items-center justify-between mb-1">
              <CardTitle className="text-xl font-bold flex items-center gap-2">
                <Crown className="h-5 w-5 text-amber-500 fill-amber-500/20" />
                {PRO_PLAN_CONFIG.name}
              </CardTitle>
              <Badge
                variant="outline"
                className="text-xs font-mono border-amber-500/40 text-amber-500 bg-amber-500/10"
              >
                Save 50%
              </Badge>
            </div>

            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-4xl font-extrabold tracking-tight text-foreground">
                ${PRO_PLAN_CONFIG.discountedPriceUsd}
              </span>
              <span className="text-lg line-through text-muted-foreground font-medium">
                ${PRO_PLAN_CONFIG.basePriceUsd}
              </span>
              <span className="text-xs text-muted-foreground font-medium">
                /month
              </span>
            </div>

            <CardDescription className="text-xs mt-2 leading-relaxed">
              Autonomous 24/7 competitive intelligence with hourly visual diffs, Gemini 2.0 analysis, and full 1-year Radar Vault archives.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 space-y-3 pt-2">
            <div className="text-xs font-semibold text-foreground uppercase tracking-wider mb-2">
              Everything in Free, plus:
            </div>
            <div className="space-y-2.5">
              {[
                "Up to 15 Competitor Domains",
                "Hourly High-Frequency Crawls",
                "Full-Page WebP Visual Screenshots",
                "Gemini 2.0 Flash AI Strategic Insights",
                "Executive PDF Intelligence Reports",
                "Slack & Discord Realtime Webhooks",
                "Full 365-Day Radar Vault Historical Dossiers",
                "Instant Pre-Populated History on Added Domains",
              ].map((feat, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 text-xs text-foreground font-medium"
                >
                  <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span className="leading-snug">{feat}</span>
                </div>
              ))}
            </div>
          </CardContent>

          <CardFooter className="pt-4 border-t flex flex-col gap-2">
            <Button
              onClick={handleProCheckout}
              disabled={loadingCheckout}
              className="w-full font-semibold bg-gradient-to-r from-primary via-primary to-amber-500 hover:opacity-95 text-primary-foreground shadow-md shadow-primary/20 gap-2"
            >
              {loadingCheckout ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Connecting to Dodo Checkout...
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4 fill-current" />
                  Get Pro — $24.50/mo (50% Off)
                </>
              )}
            </Button>
            <p className="text-[11px] text-center text-muted-foreground flex items-center justify-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Secured by Dodo Payments MoR · Cancel anytime
            </p>
          </CardFooter>
        </Card>
      </div>

      {/* Feature Comparison Matrix */}
      <div className="max-w-4xl mx-auto rounded-2xl border bg-card p-6 md:p-8 space-y-6">
        <div className="text-center space-y-1">
          <h2 className="text-xl font-bold tracking-tight">
            Compare Plan Capabilities
          </h2>
          <p className="text-xs text-muted-foreground">
            Clear differences designed for individual founders vs growing product teams.
          </p>
        </div>

        <div className="divide-y text-xs">
          <div className="grid grid-cols-3 py-3 font-semibold text-foreground">
            <div>Feature</div>
            <div className="text-center">Free Plan</div>
            <div className="text-center text-primary">Pro Intelligence</div>
          </div>

          <div className="grid grid-cols-3 py-3 items-center">
            <div className="text-muted-foreground">Competitors Monitored</div>
            <div className="text-center font-mono">3 domains</div>
            <div className="text-center font-mono font-bold text-primary">
              15 domains
            </div>
          </div>

          <div className="grid grid-cols-3 py-3 items-center">
            <div className="text-muted-foreground">Scan Frequency</div>
            <div className="text-center">Daily (24 hrs)</div>
            <div className="text-center font-bold text-primary">
              Hourly (60 mins)
            </div>
          </div>

          <div className="grid grid-cols-3 py-3 items-center">
            <div className="text-muted-foreground">Visual Screenshot Diffs</div>
            <div className="text-center text-muted-foreground">—</div>
            <div className="text-center font-bold text-primary">
              Full-Page WebP
            </div>
          </div>

          <div className="grid grid-cols-3 py-3 items-center">
            <div className="text-muted-foreground">AI Strategic Analysis</div>
            <div className="text-center">Basic Diffs</div>
            <div className="text-center font-bold text-primary">
              Gemini 2.0 Flash
            </div>
          </div>

          <div className="grid grid-cols-3 py-3 items-center">
            <div className="text-muted-foreground">Radar Vault History</div>
            <div className="text-center">From Join Date</div>
            <div className="text-center font-bold text-primary">
              365 Days Retroactive
            </div>
          </div>

          <div className="grid grid-cols-3 py-3 items-center">
            <div className="text-muted-foreground">Executive PDF Exports</div>
            <div className="text-center text-muted-foreground">—</div>
            <div className="text-center font-bold text-primary">Unlimited</div>
          </div>

          <div className="grid grid-cols-3 py-3 items-center">
            <div className="text-muted-foreground">Slack & Discord Webhooks</div>
            <div className="text-center text-muted-foreground">—</div>
            <div className="text-center font-bold text-primary">Instant</div>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <div className="max-w-3xl mx-auto space-y-4">
        <h3 className="text-lg font-bold text-center mb-6">
          Frequently Asked Questions
        </h3>

        <div className="grid gap-4">
          <div className="rounded-lg border p-4 bg-muted/20 space-y-1.5">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-primary" />
              How is the 50% discount applied?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              The Pro Plan is normally $49/month. With our launch promo, the price is automatically discounted by 50% ($24.50/month) at Dodo Payments checkout for the entire recurring duration of your subscription.
            </p>
          </div>

          <div className="rounded-lg border p-4 bg-muted/20 space-y-1.5">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-primary" />
              What payment methods does Dodo Payments accept?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Dodo Payments serves as our global Merchant of Record, accepting Visa, Mastercard, American Express, Apple Pay, Google Pay, and localized bank transfers across 150+ countries.
            </p>
          </div>

          <div className="rounded-lg border p-4 bg-muted/20 space-y-1.5">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-primary" />
              Can I cancel or manage my subscription at any time?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Yes! You can manage your billing information, download VAT invoices, or cancel anytime directly inside your account Settings using the self-serve Customer Billing Portal.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
