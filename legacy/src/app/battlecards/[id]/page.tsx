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
  Radar,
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
    <div className="min-h-screen bg-neutral-50/50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 selection:bg-neutral-200">
      {/* Top Brand & Utility Header */}
      <header className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white/90 backdrop-blur-md dark:bg-neutral-950/90 dark:border-neutral-800">
        <div className="container max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white shadow-xs border border-black/10 transition-transform group-hover:scale-105">
              <Radar className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
                Motivecho
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-neutral-200 bg-neutral-100 text-neutral-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 uppercase tracking-wider">
                Battlecard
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
        <div className="space-y-4 rounded-2xl border border-neutral-200/80 bg-white p-6 md:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-neutral-900 text-white flex items-center justify-center font-display font-medium text-sm">
                {compName.charAt(0)}
              </div>
              <div>
                <h2 className="text-base font-display font-medium text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                  {compName}
                  <a
                    href={`https://${compDomain}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 font-mono inline-flex items-center gap-1"
                  >
                    <Globe className="h-3 w-3" />
                    {compDomain}
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </h2>
                <div className="text-xs font-mono text-neutral-400 flex items-center gap-1.5 mt-0.5">
                  <Calendar className="h-3 w-3" />
                  <span>Detected on {format(detectedDate, "MMMM d, yyyy 'at' h:mm a")}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-mono px-2.5 py-0.5 rounded-md font-medium border inline-flex items-center gap-1 ${
                  threatScore > 75
                    ? "border-red-200/80 bg-red-50 text-red-700 dark:border-red-800/40 dark:bg-red-950/40 dark:text-red-400"
                    : threatScore > 40
                      ? "border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-800/40 dark:bg-amber-950/40 dark:text-amber-400"
                      : "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-400"
                }`}
              >
                <ShieldAlert className="h-3 w-3" />
                Threat: {threatScore}/100 {threatScore > 75 ? "• CRITICAL" : threatScore > 40 ? "• HIGH" : "• MODERATE"}
              </span>
              <span className="capitalize text-[11px] font-mono px-2 py-0.5 rounded-md border border-neutral-200 bg-neutral-100 text-neutral-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                {change.type}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800">
            <h1 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
              {change.title}
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed">
              {change.aiExplanation}
            </p>
          </div>
        </div>

        {/* 2-Column Battlecard Layout */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* Box 1: Motive Decoded */}
          <div className="rounded-2xl border border-purple-200 bg-purple-50/40 p-6 space-y-3 dark:border-purple-900/40 dark:bg-purple-950/20 shadow-xs">
            <div className="flex items-center gap-2 text-purple-700 dark:text-purple-400">
              <Sparkles className="h-4 w-4" />
              <h3 className="font-mono font-semibold text-xs tracking-wider uppercase">
                Competitor Motive Decoded (The &quot;Why&quot;)
              </h3>
            </div>
            <p className="text-sm md:text-base font-medium text-neutral-900 dark:text-neutral-100 leading-relaxed">
              {change.motiveDecoded ||
                `${compName} is reacting to category pressure and attempting to influence prospective buyers before the end of the quarter.`}
            </p>
            <div className="pt-3 border-t border-purple-200/60 dark:border-purple-900/40 text-xs text-neutral-600 dark:text-neutral-400 space-y-1">
              <div className="font-mono font-medium text-purple-800 dark:text-purple-300 uppercase tracking-wider text-[10px]">
                Strategic Implication:
              </div>
              <p className="leading-relaxed">{change.whyItMatters}</p>
            </div>
          </div>

          {/* Box 2: Counter-Move Recommendation */}
          <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-6 space-y-3 dark:border-blue-900/40 dark:bg-blue-950/20 shadow-xs">
            <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
              <Target className="h-4 w-4" />
              <h3 className="font-mono font-semibold text-xs tracking-wider uppercase">
                Recommended Strategic Counter-Move
              </h3>
            </div>
            <p className="text-sm md:text-base font-medium text-neutral-900 dark:text-neutral-100 leading-relaxed">
              {change.counterMove || change.recommendedAction}
            </p>
            <div className="pt-3 border-t border-blue-200/60 dark:border-blue-900/40 text-xs text-neutral-600 dark:text-neutral-400 space-y-1">
              <div className="font-mono font-medium text-blue-800 dark:text-blue-300 uppercase tracking-wider text-[10px]">
                Market Impact:
              </div>
              <p className="leading-relaxed">{change.competitiveImplication}</p>
            </div>
          </div>
        </div>

        {/* Centerpiece: Sales AE Counter-Script & Objection Handling */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-6 md:p-8 space-y-4 dark:border-amber-900/40 dark:bg-amber-950/20 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
              <Zap className="h-4 w-4" />
              <h3 className="font-display font-medium text-base md:text-lg tracking-tight">
                Turnkey Sales Counter-Script &amp; Objection Handling
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-mono font-semibold uppercase tracking-wider">
              Ready for Calls
            </span>
          </div>

          <div className="rounded-xl border border-amber-200/80 bg-white p-5 space-y-2.5 shadow-xs dark:bg-neutral-900 dark:border-amber-900/40">
            <div className="text-[11px] font-mono font-medium text-amber-800 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              AE Talking Points / Word-for-Word Script
            </div>
            <p className="text-sm md:text-base font-medium text-neutral-800 dark:text-neutral-200 leading-relaxed italic">
              &ldquo;
              {change.salesCounterScript ||
                `When the prospect mentions ${compName}'s recent announcement, point out that their change reflects a compromise in edge reliability and unbundled pricing. Emphasize that our solution delivers full enterprise guarantees without hidden overhead.`}
              &rdquo;
            </p>
          </div>
        </div>

        {/* Text Diff Summary */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 space-y-4 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-medium text-base text-neutral-900 dark:text-neutral-100 tracking-tight">
              Detected Content Difference
            </h3>
            <a
              href={change.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-mono text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 inline-flex items-center gap-1"
            >
              View live source <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            <div className="p-4 rounded-xl bg-red-50/50 dark:bg-red-950/20 border border-red-200/80 dark:border-red-900/40">
              <div className="font-mono font-semibold text-red-700 dark:text-red-400 mb-2 uppercase text-[10px] tracking-wider">
                Previous Baseline (Before)
              </div>
              <p className="whitespace-pre-wrap break-words leading-relaxed text-neutral-600 dark:text-neutral-400">
                {change.before || "Previous baseline content recorded."}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/40">
              <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 mb-2 uppercase text-[10px] tracking-wider">
                Live Detected Content (After)
              </div>
              <p className="whitespace-pre-wrap break-words leading-relaxed text-neutral-800 dark:text-neutral-200 font-medium">
                {change.after || "Live content captured on page."}
              </p>
            </div>
          </div>
        </div>

        {/* Viral Footer Banner */}
        <div className="rounded-2xl border border-neutral-800 bg-neutral-950 text-white p-8 md:p-10 text-center space-y-4 shadow-md">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-neutral-800 bg-neutral-900 text-neutral-300 font-mono text-[11px]">
            Powered by Motivecho
          </span>
          <h2 className="text-2xl md:text-3xl font-display font-medium tracking-tight text-white">
            Stop losing deals to competitor moves you didn&apos;t see coming.
          </h2>
          <p className="text-xs sm:text-sm text-neutral-400 max-w-xl mx-auto leading-relaxed">
            Motivecho continuously scans competitor pricing, messaging pivots, and secret feature rollouts — vectorizing motives into turnkey sales battlecards before your next demo call.
          </p>
          <div className="pt-3 flex flex-wrap justify-center gap-3">
            <Button asChild size="default" className="rounded-lg bg-white text-black hover:bg-neutral-200 hover:ring-4 hover:ring-white/20 text-xs font-medium px-4 h-10 gap-2">
              <Link href="/signup">
                Start Monitoring for Free <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="default" className="rounded-lg border-neutral-700 bg-transparent text-white hover:bg-neutral-900 text-xs font-medium px-4 h-10">
              <Link href="/#pricing">View Growth &amp; Scale Tiers</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
