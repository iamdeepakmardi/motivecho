"use client";

import Link from "next/link";
import { ArrowRight, Sparkles, CheckCircle2, ShieldCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";

export function BottomCTA() {
  return (
    <section className="w-full py-20 px-4 relative overflow-hidden text-center">
      {/* Background Glow Beams */}
      <div className="absolute inset-0 bg-grid-white opacity-25 pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />

      <div className="container max-w-4xl mx-auto relative z-10 p-8 sm:p-14 rounded-3xl border border-emerald-500/30 bg-zinc-950/90 backdrop-blur-2xl shadow-2xl space-y-6">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <Zap className="h-3.5 w-3.5" />
          <span>START YOUR AUTONOMOUS WATCHLIST TODAY</span>
        </div>

        {/* Title */}
        <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white max-w-2xl mx-auto leading-tight">
          Ready to decode competitor moves <span className="text-emerald-400">before your prospects</span> notice?
        </h2>

        <p className="text-sm sm:text-base text-zinc-400 max-w-lg mx-auto">
          Join high-velocity product and sales teams using Motivecho to turn competitor shifts into closed-won revenue.
        </p>

        {/* Action Button */}
        <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button
            asChild
            size="lg"
            className="relative group px-9 h-12 text-base font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-[0_0_35px_rgba(16,185,129,0.4)] transition-all overflow-hidden"
          >
            <Link href="/signup">
              {/* Shimmer light effect */}
              <div className="absolute inset-0 w-1/2 h-full bg-white/30 skew-x-12 animate-shimmer pointer-events-none" />
              <span className="relative z-10 flex items-center">
                Start Monitoring Free
                <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </Button>
        </div>

        {/* Guarantees */}
        <div className="pt-4 flex flex-wrap items-center justify-center gap-6 text-xs text-zinc-400 font-medium">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>No credit card required</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>2-minute setup</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>Continuous edge monitoring</span>
          </div>
        </div>
      </div>
    </section>
  );
}
