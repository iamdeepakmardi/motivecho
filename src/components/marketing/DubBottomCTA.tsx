import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function DubBottomCTA() {
  return (
    <section className="bg-neutral-950 text-white py-24 sm:py-32 relative overflow-hidden rounded-t-[2.5rem] sm:rounded-t-[3.5rem]">
      {/* Subtle Grid Overlay */}
      <div className="pointer-events-none absolute inset-0 bg-grid-white opacity-20 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)]" />

      <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 text-center">
        <h2 className="font-display text-3xl font-medium tracking-tight sm:text-5xl sm:leading-tight">
          Your competitor made a move at 4 AM.<br className="hidden sm:block" /> Will your reps know by 9?
        </h2>

        <p className="mt-4 text-base sm:text-lg text-neutral-400 max-w-xl mx-auto leading-relaxed">
          Motivecho monitors while you sleep. Fast-moving product, sales, and strategy teams use it to walk into every demo already armed.
        </p>

        <div className="mt-8 flex flex-row items-center justify-center gap-4">
          <Link
            href="/signup"
            className="rounded-lg border border-white bg-white px-6 py-2.5 text-sm font-semibold text-neutral-950 shadow-sm transition-all hover:bg-neutral-100 hover:ring-4 hover:ring-white/20"
          >
            Start for free
          </Link>

          <a
            href="mailto:contact@pruninglabs.com"
            className="rounded-lg border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-white/20 hover:border-white/40"
          >
            Get a demo
          </a>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs text-neutral-400">
          <span>✓ Free 14-day Pro trial</span>
          <span>✓ No credit card required</span>
          <span>✓ 2-minute setup</span>
        </div>
      </div>
    </section>
  );
}
