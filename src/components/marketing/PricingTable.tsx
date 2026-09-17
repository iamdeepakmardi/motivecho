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
  ArrowRight,
  Building2,
  Send,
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
        router.push("/signup?plan=growth");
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
      {/* 4-Tier Strategic Architecture */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch max-w-7xl mx-auto">
        {/* 1. STARTER TIER */}
        <Card className="flex flex-col border-border shadow-sm hover:border-border/80 transition-all">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between mb-1">
              <CardTitle className="text-lg font-bold">Starter</CardTitle>
              <Badge variant="outline" className="text-xs">
                Indie & Solo
              </Badge>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-3xl font-extrabold tracking-tight">$49</span>
              <span className="text-xs text-muted-foreground font-medium">/mo</span>
            </div>
            <CardDescription className="text-xs mt-2 leading-relaxed">
              Essential competitor tracking for indie founders and solopreneurs.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 space-y-3 pt-2 text-xs">
            <div className="font-semibold text-foreground uppercase tracking-wider text-[11px]">
              What&apos;s Included:
            </div>
            <div className="space-y-2">
              {[
                "Up to 5 Competitor Domains",
                "Daily Automated Crawls",
                "Text & Headline Diff Tracking",
                "Email Change Alerts",
                "Core Battlecard Generator",
                "Export Battlecards to Clipboard",
              ].map((feat, i) => (
                <div key={i} className="flex items-start gap-2 text-muted-foreground">
                  <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </CardContent>

          <CardFooter className="pt-4 border-t">
            <Button asChild className="w-full text-xs font-medium" variant="outline">
              <Link href="/signup?plan=starter">Get Started</Link>
            </Button>
          </CardFooter>
        </Card>

        {/* 2. GROWTH TIER (MOST POPULAR) */}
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
                Growth
              </CardTitle>
              <Badge variant="secondary" className="text-xs">
                Series A & B
              </Badge>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-3xl font-extrabold tracking-tight text-foreground">
                $199
              </span>
              <span className="text-xs text-muted-foreground font-medium">/mo</span>
            </div>
            <CardDescription className="text-xs mt-2 leading-relaxed">
              For scaling B2B teams needing high-frequency radar and direct Slack battlecards.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 space-y-3 pt-2 text-xs">
            <div className="font-semibold text-foreground uppercase tracking-wider text-[11px]">
              Everything in Starter, plus:
            </div>
            <div className="space-y-2">
              {[
                "Up to 25 Monitored Domains",
                "Hourly Crawl Frequencies",
                "Slack #sales-intel Integration",
                "Turnkey AE Objection Scripts",
                "AI Motive Intelligence Decoders",
                "Full-Page Visual Diff Screenshots",
                "1-Year Retroactive Radar Vault",
              ].map((feat, i) => (
                <div key={i} className="flex items-start gap-2 text-foreground font-medium">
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
                  Upgrade to Growth
                </>
              )}
            </Button>
            <p className="text-[10px] text-center text-muted-foreground flex items-center justify-center gap-1">
              <ShieldCheck className="h-3 w-3 text-emerald-500" />
              Secured by Dodo Payments
            </p>
          </CardFooter>
        </Card>

        {/* 3. SCALE TIER */}
        <Card className="flex flex-col border-border shadow-sm hover:border-border/80 transition-all">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between mb-1">
              <CardTitle className="text-lg font-bold">Scale</CardTitle>
              <Badge variant="outline" className="text-xs">
                Scale-ups
              </Badge>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-3xl font-extrabold tracking-tight">$799</span>
              <span className="text-xs text-muted-foreground font-medium">/mo</span>
            </div>
            <CardDescription className="text-xs mt-2 leading-relaxed">
              For high-velocity revenue teams requiring CRM sync, real-time crawls & full API.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 space-y-3 pt-2 text-xs">
            <div className="font-semibold text-foreground uppercase tracking-wider text-[11px]">
              Everything in Growth, plus:
            </div>
            <div className="space-y-2">
              {[
                "Unlimited Monitored Domains",
                "Real-Time Crawl Engine",
                "HubSpot & Salesforce Deal Sync",
                "Full REST & Webhook APIs",
                "Multi-Tenant Workspaces",
                "Competitive Threat Radar Index",
                "Custom Counter-Move Playbooks",
              ].map((feat, i) => (
                <div key={i} className="flex items-start gap-2 text-muted-foreground">
                  <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </CardContent>

          <CardFooter className="pt-4 border-t">
            <Button asChild className="w-full text-xs font-medium" variant="outline">
              <Link href="/signup?plan=scale">Start Scale Trial</Link>
            </Button>
          </CardFooter>
        </Card>

        {/* 4. ENTERPRISE TIER */}
        <Card className="flex flex-col border-border shadow-sm hover:border-border/80 transition-all">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between mb-1">
              <CardTitle className="text-lg font-bold">Enterprise</CardTitle>
              <Badge variant="outline" className="text-xs">
                Custom
              </Badge>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-3xl font-extrabold tracking-tight">Custom</span>
            </div>
            <CardDescription className="text-xs mt-2 leading-relaxed">
              Custom crawl SLAs, SSO/SAML, audit logs, and dedicated strategy enablement.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 space-y-3 pt-2 text-xs">
            <div className="font-semibold text-foreground uppercase tracking-wider text-[11px]">
              Enterprise Governance:
            </div>
            <div className="space-y-2">
              {[
                "SAML / Okta Single Sign-On",
                "SOC-2 Type II Audit Logs",
                "Custom Crawl Rates & Dedicated IPs",
                "Dedicated Intelligence Strategist",
                "Quarterly Threat Briefing Calls",
                "Guaranteed 99.9% Platform SLA",
              ].map((feat, i) => (
                <div key={i} className="flex items-start gap-2 text-muted-foreground">
                  <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </CardContent>

          <CardFooter className="pt-4 border-t">
            <Button asChild className="w-full text-xs font-medium" variant="outline">
              <a href="mailto:contact@pruninglabs.com">Talk to Sales</a>
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Feature Comparison Matrix */}
      <div className="max-w-5xl mx-auto rounded-2xl border bg-card p-6 md:p-8 space-y-6">
        <div className="text-center space-y-1">
          <h2 className="text-xl font-bold tracking-tight">
            Compare Tier Capabilities
          </h2>
          <p className="text-xs text-muted-foreground">
            Pick the right tier for your sales velocity and intelligence requirements.
          </p>
        </div>

        <div className="overflow-x-auto">
          <div className="divide-y text-xs min-w-[600px]">
            <div className="grid grid-cols-5 py-3 font-semibold text-foreground">
              <div>Capability</div>
              <div className="text-center">Starter ($49)</div>
              <div className="text-center text-primary font-bold">Growth ($199)</div>
              <div className="text-center">Scale ($799)</div>
              <div className="text-center">Enterprise</div>
            </div>

            <div className="grid grid-cols-5 py-3 items-center">
              <div className="text-muted-foreground">Monitored Domains</div>
              <div className="text-center font-mono">5</div>
              <div className="text-center font-mono font-bold text-primary">25</div>
              <div className="text-center font-mono font-bold">Unlimited</div>
              <div className="text-center font-mono font-bold">Unlimited</div>
            </div>

            <div className="grid grid-cols-5 py-3 items-center">
              <div className="text-muted-foreground">Crawl Frequency</div>
              <div className="text-center">Daily (24h)</div>
              <div className="text-center font-bold text-primary">Hourly (60m)</div>
              <div className="text-center font-bold">Real-Time</div>
              <div className="text-center font-bold">Custom SLA</div>
            </div>

            <div className="grid grid-cols-5 py-3 items-center">
              <div className="text-muted-foreground">Slack #sales-intel Alert</div>
              <div className="text-center text-muted-foreground">—</div>
              <div className="text-center font-bold text-primary">Included</div>
              <div className="text-center font-bold">Included</div>
              <div className="text-center font-bold">Custom Bots</div>
            </div>

            <div className="grid grid-cols-5 py-3 items-center">
              <div className="text-muted-foreground">CRM Deal Integration</div>
              <div className="text-center text-muted-foreground">—</div>
              <div className="text-center text-muted-foreground">Export Only</div>
              <div className="text-center font-bold text-primary">HubSpot & SFDC</div>
              <div className="text-center font-bold">Full 2-Way Sync</div>
            </div>

            <div className="grid grid-cols-5 py-3 items-center">
              <div className="text-muted-foreground">Motive Intelligence Decoders</div>
              <div className="text-center text-muted-foreground">Basic</div>
              <div className="text-center font-bold text-primary">Full Decoders</div>
              <div className="text-center font-bold text-primary">Full Decoders</div>
              <div className="text-center font-bold text-primary">Custom AI Prompts</div>
            </div>

            <div className="grid grid-cols-5 py-3 items-center">
              <div className="text-muted-foreground">Security & Compliance</div>
              <div className="text-center">Standard</div>
              <div className="text-center">Standard</div>
              <div className="text-center">API Keys & RBAC</div>
              <div className="text-center font-bold text-primary">SAML / SSO & SOC-2</div>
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
              Yes! Motivecho supports four domain types: Direct Competitors, Own Domains (monitored for copy drift, regressions, and SEO traps), Tech Partners (monitored for API and pricing shifts), and Market Signals (emerging VC-backed entrants).
            </p>
          </div>

          <div className="rounded-lg border p-4 bg-muted/20 space-y-1.5">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-primary" />
              How do Sales Battlecards work with Slack?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              When an important competitor change is detected, Motivecho automatically vectorizes the difference into an AE objection script and dispatches a formatted card into your team&apos;s Slack channel with a 1-click shareable public link.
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
        </div>
      </div>
    </div>
  );
}
