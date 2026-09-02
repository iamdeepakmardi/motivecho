import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight, CheckCircle2, ShieldCheck, Zap, Activity, Globe } from "lucide-react";
import { LiveDiffDemo } from "@/components/marketing/LiveDiffDemo";

export default function Home() {
  return (
    <div className="flex flex-col items-center">
      {/* Hero Section */}
      <section className="w-full pt-20 md:pt-28 pb-16 md:pb-20 text-center px-4 overflow-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent pointer-events-none" />

        <div className="container max-w-5xl mx-auto space-y-6 relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20 shadow-sm animate-fade-in">
            <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse" />
            Autonomous Competitor Monitoring & AI Diff Analysis
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight text-balance leading-tight">
            Never be blindsided by a <span className="text-primary">competitor</span> again.
          </h1>

          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto text-balance leading-relaxed">
            Automated monitoring of pricing shifts, positioning changes, and product feature releases across your competitive landscape — delivered with AI-driven tactical battlecards.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
            <Button asChild size="lg" className="px-8 h-12 text-base font-semibold shadow-lg shadow-primary/20">
              <Link href="/signup">
                Start Monitoring Free
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="px-8 h-12 text-base">
              <Link href="/features">Explore Platform</Link>
            </Button>
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-center gap-6 text-xs text-muted-foreground font-medium">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              No credit card required
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Setup in 2 minutes
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Hourly automated crawls
            </div>
          </div>
        </div>

        {/* Live Interactive Diff Widget */}
        <div className="container max-w-5xl mx-auto mt-12 md:mt-16 px-2 sm:px-4">
          <LiveDiffDemo />
        </div>
      </section>

      {/* Value Prop Section */}
      <section className="w-full py-20 bg-muted/40 border-y">
        <div className="container max-w-6xl mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
            <h2 className="text-3xl font-bold tracking-tight">
              Built for high-velocity product & sales teams
            </h2>
            <p className="text-muted-foreground text-sm">
              Replace manual competitor checking with an autonomous engine that flags actionable signals before your prospects bring them up.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="space-y-4 p-6 bg-card rounded-xl border shadow-sm hover:border-primary/40 transition-colors">
              <div className="h-12 w-12 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center mb-4">
                <Activity className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold">Real-time Detection</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Autonomous crawlers scan competitor homepages, pricing tables, and changelogs on scheduled cadences, isolating structural diffs with zero noise.
              </p>
            </div>

            <div className="space-y-4 p-6 bg-card rounded-xl border shadow-sm hover:border-primary/40 transition-colors">
              <div className="h-12 w-12 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center mb-4">
                <Zap className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold">AI Strategic Implication</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Don&apos;t just see raw text diffs. Our Gemini-powered engine decodes the strategic motive behind changes and suggests concrete tactical responses.
              </p>
            </div>

            <div className="space-y-4 p-6 bg-card rounded-xl border shadow-sm hover:border-primary/40 transition-colors">
              <div className="h-12 w-12 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-4">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold">Executive Digests</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Automatically receive high-impact email alerts and one-click weekly executive PDF reports to keep leadership and sales fully aligned.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="w-full py-20 px-4 text-center">
        <div className="container max-w-4xl mx-auto space-y-6 p-10 md:p-16 rounded-2xl bg-gradient-to-b from-primary/10 via-primary/5 to-transparent border border-primary/20">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
            Ready to track your competitive landscape?
          </h2>
          <p className="text-muted-foreground text-sm max-w-xl mx-auto">
            Get instant alerts when competitors drop prices, change headlines, or ship key features.
          </p>
          <div className="pt-2">
            <Button asChild size="lg" className="px-8 font-semibold">
              <Link href="/signup">
                Create Free Workspace
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
