"use client";

import { Sparkles, Star } from "lucide-react";

interface Testimonial {
  quote: string;
  name: string;
  role: string;
  company: string;
  metric: string;
}

const TESTIMONIALS: Testimonial[] = [
  {
    quote: "Our sales reps used to get ambushed on prospect calls when competitors dropped pricing. Motivecho alerts us hours before prospects notice.",
    name: "Alex Rivera",
    role: "VP of Product Marketing",
    company: "CloudScale Inc.",
    metric: "+24% Win Rate on Head-to-Head Deals",
  },
  {
    quote: "The Gemini motive decoder is magic. It doesn't just show that a pricing table changed; it explains why they did it and how to counter it.",
    name: "Elena Rostova",
    role: "Head of Product Strategy",
    company: "Vektor Labs",
    metric: "Saved 15 hrs/week in manual research",
  },
  {
    quote: "We caught our primary rival removing self-serve SAML SSO 3 hours after deployment and ran a targeted campaign that closed 6 enterprise accounts.",
    name: "Marcus Chen",
    role: "VP of Sales",
    company: "AuthMatrix",
    metric: "$180k Pipeline Generated",
  },
  {
    quote: "Visualping was driving our team crazy with false alarms from cookie banners. Motivecho has zero noise and 100% actionable battlecards.",
    name: "Sarah Jenkins",
    role: "Director of Competitive Intelligence",
    company: "SaaSFlow",
    metric: "99.4% Noise Reduction",
  },
];

export function TestimonialsMarquee() {
  return (
    <section className="w-full py-20 px-4 relative overflow-hidden">
      <div className="container max-w-6xl mx-auto relative z-10 mb-12 text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono bg-amber-500/10 text-amber-400 border border-amber-500/20">
          <Sparkles className="h-3.5 w-3.5" />
          <span>PROVEN IMPACT</span>
        </div>
        <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white">
          Trusted by high-velocity <span className="text-amber-400">product & sales teams</span>.
        </h2>
        <p className="text-sm sm:text-base text-zinc-400 max-w-xl mx-auto">
          See how leading revenue teams win more deals with autonomous competitive motive intelligence.
        </p>
      </div>

      {/* Marquee Track (1 single smooth marquee container) */}
      <div className="relative w-full overflow-hidden mask-fade-edges">
        {/* Left & Right subtle gradient fade */}
        <div className="absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none" />

        <div className="flex gap-5 w-max animate-marquee py-4">
          {[...TESTIMONIALS, ...TESTIMONIALS].map((t, idx) => (
            <div
              key={idx}
              className="w-[340px] sm:w-[380px] p-6 rounded-2xl border border-white/10 bg-zinc-950/70 backdrop-blur-xl shadow-xl flex flex-col justify-between hover:border-amber-500/30 transition-all space-y-4"
            >
              {/* Star Rating & Impact Pill */}
              <div className="flex items-center justify-between">
                <div className="flex text-amber-400 gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-amber-400" />
                  ))}
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 font-semibold">
                  {t.metric}
                </span>
              </div>

              {/* Quote Body */}
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed italic">
                &ldquo;{t.quote}&rdquo;
              </p>

              {/* Author Footer */}
              <div className="border-t border-white/10 pt-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-emerald-400 flex items-center justify-center font-bold text-xs text-zinc-950">
                  {t.name.split(" ").map((n) => n[0]).join("")}
                </div>
                <div className="text-left">
                  <div className="text-xs font-bold text-white">{t.name}</div>
                  <div className="text-[11px] text-zinc-400">{t.role} · {t.company}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
