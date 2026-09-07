"use client";

import { Activity, Clock, ShieldCheck, Zap } from "lucide-react";

export function SocialProofBar() {
  return (
    <section className="w-full py-12 border-y border-white/10 bg-zinc-950/60 backdrop-blur-md">
      <div className="container max-w-6xl mx-auto px-4">
        {/* Real-time telemetry metric counters */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center mb-10 pb-8 border-b border-white/10">
          <div className="space-y-1">
            <div className="flex items-center justify-center gap-1 text-2xl sm:text-3xl font-extrabold text-white font-mono">
              <Activity className="h-5 w-5 text-emerald-400" />
              <span>4.8M+</span>
            </div>
            <p className="text-xs text-zinc-400 font-medium">Pages Monitored Hourly</p>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-center gap-1 text-2xl sm:text-3xl font-extrabold text-white font-mono">
              <Clock className="h-5 w-5 text-cyan-400" />
              <span>&lt; 45s</span>
            </div>
            <p className="text-xs text-zinc-400 font-medium">Detection-to-Alert Latency</p>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-center gap-1 text-2xl sm:text-3xl font-extrabold text-white font-mono">
              <ShieldCheck className="h-5 w-5 text-indigo-400" />
              <span>99.4%</span>
            </div>
            <p className="text-xs text-zinc-400 font-medium">AI Noise Elimination</p>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-center gap-1 text-2xl sm:text-3xl font-extrabold text-white font-mono">
              <Zap className="h-5 w-5 text-amber-400" />
              <span>12,000+</span>
            </div>
            <p className="text-xs text-zinc-400 font-medium">Battlecards Dispatched</p>
          </div>
        </div>

        {/* Monogram Brand Trust Row */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <span className="text-xs font-mono uppercase tracking-widest text-zinc-500 text-center md:text-left">
            Trusted by product & sales teams scaling with
          </span>

          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-12 opacity-70 grayscale hover:grayscale-0 transition-all">
            {/* Supabase Monogram SVG */}
            <div className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors">
              <svg className="h-5 w-5 fill-emerald-400" viewBox="0 0 24 24">
                <path d="M21.362 9.354H12V.396a.396.396 0 0 0-.716-.233L2.203 12.424a.792.792 0 0 0 .616 1.272H12v8.958a.396.396 0 0 0 .716.233l9.081-12.261a.792.792 0 0 0-.435-1.272z" />
              </svg>
              <span className="font-semibold text-sm tracking-tight">Supabase</span>
            </div>

            {/* Vercel Monogram SVG */}
            <div className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors">
              <svg className="h-4 w-4 fill-white" viewBox="0 0 24 24">
                <path d="M24 22.525H0l12-21.05 12 21.05z" />
              </svg>
              <span className="font-semibold text-sm tracking-tight">Vercel</span>
            </div>

            {/* Cloudflare Monogram SVG */}
            <div className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors">
              <svg className="h-5 w-5 fill-amber-400" viewBox="0 0 24 24">
                <path d="M18.2 8.7c-.5-2.6-2.8-4.7-5.6-4.7-2.4 0-4.5 1.5-5.3 3.6-2.1.2-3.8 2-3.8 4.2 0 2.3 1.9 4.2 4.2 4.2h10.4c1.9 0 3.5-1.6 3.5-3.5 0-1.8-1.4-3.3-3.4-3.8z" />
              </svg>
              <span className="font-semibold text-sm tracking-tight">Cloudflare</span>
            </div>

            {/* Linear Monogram SVG */}
            <div className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors">
              <svg className="h-4 w-4 fill-indigo-400" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" fill="none" />
                <path d="M7 17L17 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <span className="font-semibold text-sm tracking-tight">Linear</span>
            </div>

            {/* Datadog Monogram SVG */}
            <div className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors">
              <svg className="h-5 w-5 fill-purple-400" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
              </svg>
              <span className="font-semibold text-sm tracking-tight">Datadog</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
