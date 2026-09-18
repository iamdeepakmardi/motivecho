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
  Building2,
} from "lucide-react";
import { toast } from "sonner";
import { PRO_PLAN_CONFIG, PRICING_TIERS } from "@/lib/payments/dodo";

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
      {/* 3-Tier Architecture aligned with Dodo Payments backend */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch max-w-6xl mx-auto">
        {/* 1. SCOUT (FREE) TIER */}
        <Card className="flex flex-col border-border shadow-sm hover:border-border/80 transition-all">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between mb-1">
              <CardTitle className="text-lg font-bold">Scout</CardTitle>
              <Badge variant="outline" className="text-xs">
                Indie &amp; Solo
              </Badge>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-3xl font-extrabold tracking-tight">$0</span>
              <span className="text-xs text-muted-foreground font-medium">
                /mo
              </span>
            </div>
            <CardDescription className="text-xs mt-2 leading-relaxed">
              Essential competitor tracking for indie founders and solo
              operators.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 space-y-3 pt-2 text-xs">
            <div className="font-semibold text-foreground uppercase tracking-wider text-[11px]">
              What&apos;s Included:
            </div>
            <div className="space-y-2">
              {[
                `Up to ${PRICING_TIERS.free.maxDomains} Monitored Competitors`,
                "Daily Automated Crawls (24h)",
                "Visual & Text Diff Tracking",
                "Email Change Notifications",
                "Core Battlecard Generator",
                "30-Day Change History",
                "Export Battlecards to Clipboard",
              ].map((feat, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 text-muted-foreground"
                >
                  <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </CardContent>

          <CardFooter className="pt-4 border-t">
            <Button
              asChild
              className="w-full text-xs font-medium"
              variant="outline"
            >
              <Link href="/signup?plan=free">Get Started Free</Link>
            </Button>
          </CardFooter>
        </Card>

        {/* 2. RADAR PRO (MOST POPULAR) */}
        <Card className="flex flex-col relative border-primary shadow-xl shadow-primary/10 ring-2 ring-primary bg-gradient-to-b from-card to-primary/[0.02] transition-all">
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex gap-1">
            <Badge className="bg-primary text-primary-foreground font-semibold text-[11px] px-3 py-0.5 shadow-sm gap-1">
              <Sparkles className="h-3 w-3" /> Most Popular
            </Badge>
          </div>

          <CardHeader className="pb-4 pt-5">
            <div className="flex items-center justify-between mb-1">
              <CardTitle className="text-lg font-bold flex items-center gap-1.5">
                <Crown className="h-4 w-4 text-amber-500 fill-amber-500/20" />
                Radar Pro
              </CardTitle>
              <Badge variant="secondary" className="text-xs">
                Series A &amp; SaaS
              </Badge>
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-extrabold tracking-tight text-foreground">
                ${PRO_PLAN_CONFIG.discountedPriceUsd}
              </span>
              <span className="text-sm text-muted-foreground line-through">
                ${PRO_PLAN_CONFIG.basePriceUsd}
              </span>
              <span className="text-xs text-muted-foreground font-medium">
                /mo
              </span>
            </div>
            <CardDescription className="text-xs mt-2 leading-relaxed">
              For scaling B2B teams needing high-frequency radar, AI motive
              decoders, and Slack alerts.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 space-y-3 pt-2 text-xs">
            <div className="font-semibold text-foreground uppercase tracking-wider text-[11px]">
              Everything in Scout, plus:
            </div>
            <div className="space-y-2">
              {[
                `Up to ${PRO_PLAN_CONFIG.maxCompetitors} Monitored Competitors`,
                "Hourly Crawl Frequencies (60m)",
                "Slack #sales-intel Block Kit Alerts",
                "AI Motive Intelligence Decoders",
                "Turnkey AE Sales Objection Scripts",
                "Full-Page Visual Diff Screenshots",
                "1-Year Retroactive Radar Vault",
                "Instant Webhook & Dispatch API",
              ].map((feat, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 text-foreground font-medium"
                >
                  <Check className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </CardContent>

          <CardFooter className="pt-4 border-t flex flex-col gap-2">
            <Button
              onClick={handleProCheckout}
              disabled={loadingCheckout}
              className="w-full text-xs font-semibold bg-gradient-to-r from-primary to-amber-500 hover:opacity-95 text-primary-foreground shadow-md gap-1.5"
            >
              {loadingCheckout ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <Zap className="h-3.5 w-3.5 fill-current" />
                  Upgrade to Pro
                </>
              )}
            </Button>
            <p className="text-[10px] text-center text-muted-foreground flex items-center justify-center gap-1">
              <ShieldCheck className="h-3 w-3 text-emerald-500" />
              Secured by Dodo Payments
            </p>
          </CardFooter>
        </Card>

        {/* 3. ENTERPRISE TIER */}
        <Card className="flex flex-col border-border shadow-sm hover:border-border/80 transition-all">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between mb-1">
              <CardTitle className="text-lg font-bold flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-neutral-400" />
                Enterprise
              </CardTitle>
              <Badge variant="outline" className="text-xs">
                Scale &amp; Security
              </Badge>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-3xl font-extrabold tracking-tight">
                Custom
              </span>
            </div>
            <CardDescription className="text-xs mt-2 leading-relaxed">
              Custom crawl SLAs, SSO/SAML, audit logs, and dedicated strategy
              enablement.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 space-y-3 pt-2 text-xs">
            <div className="font-semibold text-foreground uppercase tracking-wider text-[11px]">
              Enterprise Governance:
            </div>
            <div className="space-y-2">
              {[
                "Unlimited Monitored Competitors",
                "Sub-Minute Priority Crawl SLA",
                "Multi-Tenant Workspaces & RBAC Roles",
                "Full REST API & Custom Webhooks",
                "SAML / Okta Single Sign-On",
                "SOC-2 Type II Audit Logs",
                "Dedicated Intelligence Strategist",
                "Custom Counter-Move Playbooks",
              ].map((feat, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 text-muted-foreground"
                >
                  <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </CardContent>

          <CardFooter className="pt-4 border-t">
            <Button
              asChild
              className="w-full text-xs font-medium"
              variant="outline"
            >
              <a href="mailto:contact@pruninglabs.com">Talk to Sales</a>
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Feature Comparison Matrix */}
      <div className="max-w-4xl mx-auto rounded-2xl border bg-card p-6 md:p-8 space-y-6">
        <div className="text-center space-y-1">
          <h2 className="text-xl font-bold tracking-tight">
            Compare Tier Capabilities
          </h2>
          <p className="text-xs text-muted-foreground">
            Pick the right tier for your sales velocity and intelligence
            requirements.
          </p>
        </div>

        <div className="overflow-x-auto">
          <div className="divide-y text-xs min-w-[500px]">
            <div className="grid grid-cols-4 py-3 font-semibold text-foreground">
              <div>Capability</div>
              <div className="text-center">Scout ($0)</div>
              <div className="text-center text-primary font-bold">
                Radar Pro ($39/mo)
              </div>
              <div className="text-center">Enterprise</div>
            </div>

            <div className="grid grid-cols-4 py-3 items-center">
              <div className="text-muted-foreground">Monitored Competitors</div>
              <div className="text-center font-mono">2</div>
              <div className="text-center font-mono font-bold text-primary">
                25
              </div>
              <div className="text-center font-mono font-bold">Unlimited</div>
            </div>

            <div className="grid grid-cols-4 py-3 items-center">
              <div className="text-muted-foreground">Crawl Frequency</div>
              <div className="text-center">Daily (24h)</div>
              <div className="text-center font-bold text-primary">
                Hourly (60m)
              </div>
              <div className="text-center font-bold">Custom SLA</div>
            </div>

            <div className="grid grid-cols-4 py-3 items-center">
              <div className="text-muted-foreground">Alert Dispatches</div>
              <div className="text-center text-muted-foreground">
                Email Only
              </div>
              <div className="text-center font-bold text-primary">
                Slack Block Kit + Email
              </div>
              <div className="text-center font-bold">
                Custom Webhooks &amp; Bots
              </div>
            </div>

            <div className="grid grid-cols-4 py-3 items-center">
              <div className="text-muted-foreground">AI Motive Decoders</div>
              <div className="text-center text-muted-foreground">Basic</div>
              <div className="text-center font-bold text-primary">
                Gemini Motive Reasoning
              </div>
              <div className="text-center font-bold">Custom LLM Prompts</div>
            </div>

            <div className="grid grid-cols-4 py-3 items-center">
              <div className="text-muted-foreground">AE Objection Scripts</div>
              <div className="text-center text-muted-foreground">—</div>
              <div className="text-center font-bold text-primary">
                Turnkey Battlecards
              </div>
              <div className="text-center font-bold">
                Custom Sales Playbooks
              </div>
            </div>

            <div className="grid grid-cols-4 py-3 items-center">
              <div className="text-muted-foreground">History Retention</div>
              <div className="text-center">30 Days</div>
              <div className="text-center font-bold text-primary">
                1-Year Radar Vault
              </div>
              <div className="text-center font-bold">Unlimited Ledger</div>
            </div>

            <div className="grid grid-cols-4 py-3 items-center">
              <div className="text-muted-foreground">
                Security &amp; Compliance
              </div>
              <div className="text-center">Standard</div>
              <div className="text-center">RBAC &amp; API Keys</div>
              <div className="text-center font-bold text-primary">
                SAML / SSO &amp; SOC-2
              </div>
            </div>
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
              Can I monitor my own domain and technology partners?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Yes! Motivecho supports four domain types: Direct Competitors, Own
              Domains (monitored for copy drift, regressions, and SEO traps),
              Tech Partners (monitored for API and pricing shifts), and Market
              Signals (emerging entrants).
            </p>
          </div>

          <div className="rounded-lg border p-4 bg-muted/20 space-y-1.5">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-primary" />
              How do Sales Battlecards work with Slack?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              When an important competitor change is detected, Motivecho
              automatically decodes the competitive motive, formulates an AE
              objection script, and dispatches a formatted Block Kit card to
              your team&apos;s Slack channel.
            </p>
          </div>

          <div className="rounded-lg border p-4 bg-muted/20 space-y-1.5">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-primary" />
              What payment methods does Dodo Payments accept?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Dodo Payments serves as our global Merchant of Record, accepting
              Visa, Mastercard, American Express, Apple Pay, Google Pay, and
              localized bank transfers across 150+ countries.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
