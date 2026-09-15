import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getChangeById } from "@/lib/services/changes";
import { getCompetitorById } from "@/lib/services/competitors";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ShieldAlert,
  ArrowRight,
  Sparkles,
  ExternalLink,
  Target,
  Zap,
  CheckCircle2,
  Calendar,
  Globe,
  Radio,
} from "lucide-react";
import { format } from "date-fns";
import { BattlecardClientActions } from "./BattlecardClientActions";

interface BattlecardPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: BattlecardPageProps): Promise<Metadata> {
  const { id } = await params;
  const change = await getChangeById(id);
  const competitor = change ? await getCompetitorById(change.competitorId) : null;

  const compName = competitor?.name || "Competitor";
  const title = change
    ? `${compName} Battlecard: ${change.title} | Motivecho`
    : "Sales Battlecard | Motivecho Motive Intelligence";

  const description = change?.motiveDecoded
    ? `Motive Decoded: ${change.motiveDecoded.slice(0, 160)}`
    : `Turnkey sales battlecard and competitive objection scripts for ${compName}.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
    },
  };
}

export default async function PublicBattlecardPage({
  params,
}: BattlecardPageProps) {
  const { id } = await params;
  let change = await getChangeById(id);
  let competitor = change ? await getCompetitorById(change.competitorId) : null;

  // Fallback demo battlecard if requested with a demo ID or not in database
  if (!change) {
    if (id.includes("demo") || id.includes("stripe")) {
      change = {
        id: "demo-stripe-pricing",
        competitorId: "comp-demo-stripe",
        type: "pricing",
        title: "Stripe Restructured Enterprise Checkout & Added Separate Fraud Fees",
        before: "Standard unified rate: 2.9% + 30¢ per transaction including Radar security.",
        after: "Base transaction fee: 2.9% + 30¢. Advanced Radar fraud protection now billed as +5¢ per authorization.",
        aiExplanation: "Stripe unbundled their built-in fraud prevention tool into a separate paid add-on, raising total cost of ownership for scaling merchants.",
        whyItMatters: "Direct price hike that increases total fees by 15-22% for mid-market merchants processing high authorization volumes.",
        competitiveImplication: "Merchants evaluating Stripe vs alternatives are sensitive to surprise authorization fees.",
        recommendedAction: "Position all-inclusive security & SLA pricing on upcoming prospect discovery calls.",
        motiveDecoded: "Reacting to gross margin compression in commoditized payments by unbundling premium value-add services into separate high-margin line items.",
        threatScore: 88,
        salesCounterScript: 'When the prospect claims Stripe is cheaper: "Notice that their headline 2.9% + 30¢ rate now excludes advanced fraud rules and dedicated phone support. We provide complete enterprise fraud filtering and 99.99% SLAs out of the box with zero per-authorization surprise charges."',
        counterMove: "Publish a live Total Cost of Ownership calculator comparing all-inclusive transparent rates against hidden line-item add-ons.",
        impact: "high",
        detectedAt: new Date().toISOString(),
        sourceUrl: "https://stripe.com/pricing",
        reviewed: true,
      };
      competitor = {
        id: "comp-demo-stripe",
        name: "Stripe",
        domain: "stripe.com",
        industry: "Fintech & Payments",
        monitoringFrequency: "hourly",
        status: "active",
        riskScore: 88,
        changesCount: 14,
        highImpactChangesCount: 5,
        lastChangeAt: new Date().toISOString(),
        currentHeadline: "Financial infrastructure for the internet",
        currentPositioning: "Global developer-first payment and subscription processing",
        currentPricingSummary: "Pay-as-you-go with separate modular add-on pricing",
        featureCategories: ["Payments", "Billing", "Fraud Prevention", "Connect"],
      };
    } else {
      notFound();
    }
  }

  const compName = competitor?.name || "Competitor";
  const compDomain = competitor?.domain || "company.com";
  const threatScore = change.threatScore ?? (change.impact === "high" ? 88 : change.impact === "medium" ? 62 : 35);
  const detectedDate = change.detectedAt ? new Date(change.detectedAt) : new Date();

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20">
      {/* Top Brand & Utility Header */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="container max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight text-lg group">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-primary via-primary/80 to-primary/40 flex items-center justify-center text-primary-foreground shadow-sm shadow-primary/20 transition-transform group-hover:scale-105">
              <Radio className="h-4 w-4" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold tracking-tight">Motivecho</span>
                <span className="text-xs px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold">
                  Battlecard
                </span>
              </div>
              <span className="text-[10px] text-muted-foreground hidden sm:inline">
                Autonomous Motive Intelligence
              </span>
            </div>
          </Link>

          <BattlecardClientActions
            changeId={change.id}
            competitorName={compName}
            headline={change.title}
            motive={change.motiveDecoded || change.whyItMatters}
            script={change.salesCounterScript || change.recommendedAction}
          />
        </div>
      </header>

      {/* Main Content Area */}
      <main className="container max-w-5xl mx-auto px-4 py-10 space-y-8">
        {/* Battlecard Hero Header */}
        <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-6 md:p-8 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-base border border-primary/20">
                {compName.charAt(0)}
              </div>
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  {compName}
                  <a
                    href={`https://${compDomain}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-muted-foreground hover:text-foreground font-mono inline-flex items-center gap-1"
                  >
                    <Globe className="h-3 w-3" />
                    {compDomain}
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </h2>
                <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                  <Calendar className="h-3 w-3" />
                  <span>Detected on {format(detectedDate, "MMMM d, yyyy 'at' h:mm a")}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className={`text-xs px-3 py-1 font-semibold uppercase tracking-wider ${
                  threatScore > 75
                    ? "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                    : threatScore > 40
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5 mr-1" />
                Threat Score: {threatScore}/100 {threatScore > 75 ? "• CRITICAL" : threatScore > 40 ? "• HIGH" : "• MODERATE"}
              </Badge>
              <Badge variant="secondary" className="capitalize text-xs">
                {change.type}
              </Badge>
            </div>
          </div>

          <div className="pt-2 border-t border-border/40">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-foreground">
              {change.title}
            </h1>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              {change.aiExplanation}
            </p>
          </div>
        </div>

        {/* 2-Column Battlecard Layout */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* Box 1: Motive Decoded */}
          <div className="rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-500/5 via-transparent to-transparent p-6 space-y-3">
            <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400">
              <Sparkles className="h-5 w-5" />
              <h3 className="font-bold text-base tracking-tight uppercase text-xs">
                Competitor Motive Decoded (The &quot;Why&quot;)
              </h3>
            </div>
            <p className="text-sm md:text-base font-medium text-foreground leading-relaxed">
              {change.motiveDecoded ||
                `${compName} is reacting to category pressure and attempting to influence prospective buyers before the end of the quarter.`}
            </p>
            <div className="pt-3 border-t border-purple-500/10 text-xs text-muted-foreground space-y-1">
              <div className="font-semibold text-foreground">Strategic Implication:</div>
              <p>{change.whyItMatters}</p>
            </div>
          </div>

          {/* Box 2: Counter-Move Recommendation */}
          <div className="rounded-2xl border border-blue-500/30 bg-gradient-to-br from-blue-500/5 via-transparent to-transparent p-6 space-y-3">
            <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
              <Target className="h-5 w-5" />
              <h3 className="font-bold text-base tracking-tight uppercase text-xs">
                Recommended Strategic Counter-Move
              </h3>
            </div>
            <p className="text-sm md:text-base font-medium text-foreground leading-relaxed">
              {change.counterMove || change.recommendedAction}
            </p>
            <div className="pt-3 border-t border-blue-500/10 text-xs text-muted-foreground space-y-1">
              <div className="font-semibold text-foreground">Market Impact:</div>
              <p>{change.competitiveImplication}</p>
            </div>
          </div>
        </div>

        {/* Centerpiece: Sales AE Counter-Script & Objection Handling */}
        <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/5 dark:bg-emerald-950/20 p-6 md:p-8 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400">
              <Zap className="h-5 w-5" />
              <h3 className="font-extrabold text-base md:text-lg tracking-tight">
                Turnkey Sales Counter-Script & Objection Handling
              </h3>
            </div>
            <Badge className="bg-emerald-600 text-white hover:bg-emerald-700 text-[11px]">
              Ready for Prospect Calls
            </Badge>
          </div>

          <div className="rounded-xl border border-emerald-500/20 bg-background/80 p-5 space-y-3 shadow-inner">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              AE Talking Points / Word-for-Word Script
            </div>
            <p className="text-sm md:text-base font-medium text-foreground leading-relaxed italic">
              &ldquo;
              {change.salesCounterScript ||
                `When the prospect mentions ${compName}'s recent announcement, point out that their change reflects a compromise in edge reliability and unbundled pricing. Emphasize that our solution delivers full enterprise guarantees without hidden overhead.`}
              &rdquo;
            </p>
          </div>
        </div>

        {/* Text Diff Summary */}
        <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base">Detected Content Difference</h3>
            <a
              href={change.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-primary hover:underline inline-flex items-center gap-1"
            >
              View live source <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            <div className="p-3.5 rounded-lg bg-red-500/5 dark:bg-red-950/20 border border-red-200/80 dark:border-red-900/40">
              <div className="font-sans font-semibold text-red-600 dark:text-red-400 mb-2 uppercase text-[10px]">
                Previous Baseline (Before)
              </div>
              <p className="whitespace-pre-wrap break-words leading-relaxed text-muted-foreground">
                {change.before || "Previous baseline content recorded."}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-emerald-500/5 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/40">
              <div className="font-sans font-semibold text-emerald-600 dark:text-emerald-400 mb-2 uppercase text-[10px]">
                Live Detected Content (After)
              </div>
              <p className="whitespace-pre-wrap break-words leading-relaxed text-foreground">
                {change.after || "Live content captured on page."}
              </p>
            </div>
          </div>
        </div>

        {/* Viral Footer Banner */}
        <div className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-background p-8 text-center space-y-4 shadow-sm">
          <Badge variant="outline" className="border-primary/40 text-primary">
            Powered by Motivecho
          </Badge>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">
            Stop losing deals to competitor moves you didn&apos;t see coming.
          </h2>
          <p className="text-sm text-muted-foreground max-w-xl mx-auto">
            Motivecho continuously scans competitor pricing, messaging pivots, and secret feature rollouts — vectorizing motives into turnkey sales battlecards before your next demo call.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="gap-2 font-semibold">
              <Link href="/signup">
                Start Monitoring for Free <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/pricing">View Growth & Scale Tiers</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
