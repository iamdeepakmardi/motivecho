import Link from "next/link";

export function DubTestimonials() {
  return (
    <section className="border-t border-neutral-200/80 bg-neutral-50/50 py-24 sm:py-32">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Featured Editorial Quote (Matching Dub.co Huberman Lab Testimonial) */}
        <div className="relative rounded-3xl border border-neutral-200/80 bg-white p-8 sm:p-14 shadow-xs">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-6 mb-8">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-neutral-400">
              Executive Spotlight
            </span>
            <div className="rounded-md border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-bold text-neutral-800 tracking-wider">
              CLOUDSCALE SYSTEMS
            </div>
          </div>

          <blockquote className="font-display text-2xl sm:text-3xl font-medium text-neutral-900 leading-snug">
            &ldquo;What the Motivecho team has built is remarkable. We used to spend hours manually checking competitor pricing tables and release notes. Motivecho flagged a major competitor shift at 4 AM and had our sales battlecard ready before our 9 AM pipeline standup. We saved three enterprise deals that week.&rdquo;
          </blockquote>

          <div className="mt-8 flex items-center gap-3 pt-6 border-t border-neutral-100">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-900 font-bold text-xs text-white">
              MV
            </div>
            <div>
              <div className="text-sm font-semibold text-neutral-900">
                Marcus Vance
              </div>
              <div className="text-xs text-neutral-500">
                VP of Global Sales, CloudScale Systems
              </div>
            </div>
          </div>
        </div>

        {/* Secondary Testimonials Row */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs">
            <p className="text-sm text-neutral-600 leading-relaxed">
              &ldquo;A competitor quietly moved their SAML SSO behind an enterprise paywall. We caught it in the Motivecho feed, updated our battlecard the same day, and used it to close two deals that week where the prospect had been actively evaluating them.&rdquo;
            </p>
            <div className="mt-5 flex items-center gap-2.5 text-xs">
              <div className="h-7 w-7 rounded-full bg-purple-600 text-white flex items-center justify-center font-bold text-[10px]">
                ER
              </div>
              <div>
                <span className="font-semibold text-neutral-900">Elena Rostova</span>
                <span className="text-neutral-400"> · Head of Product Marketing</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs">
            <p className="text-sm text-neutral-600 leading-relaxed">
              &ldquo;We set up the Slack integration in 90 seconds. Next morning, Motivecho flagged a competitor dropping their entry price by 35%. Our rep walked into that demo already armed. We won the deal.&rdquo;
            </p>
            <div className="mt-5 flex items-center gap-2.5 text-xs">
              <div className="h-7 w-7 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-[10px]">
                LO
              </div>
              <div>
                <span className="font-semibold text-neutral-900">Liam O&apos;Connor</span>
                <span className="text-neutral-400"> · Co-Founder &amp; CEO, AuthMatrix</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
