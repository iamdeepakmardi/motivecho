import {
  CreditCard,
  FileCode,
  ShieldCheck,
  Compass,
  LayoutTemplate,
  Check,
} from "lucide-react";

export function SurfaceTypes() {
  const surfaces = [
    {
      title: "Pricing & Packaging",
      icon: CreditCard,
      description:
        "Tier additions, price hikes, seat caps, enterprise feature gating, and hidden grandfathering clause removals.",
      example: "stripe.com/pricing",
      event: "Starter Tier price raised +$29/mo",
    },
    {
      title: "Changelogs & Releases",
      icon: FileCode,
      description:
        "Unannounced features, stealth deprecations, new SDK integrations, and beta tags before public marketing blitzes.",
      example: "linear.app/changelog",
      event: "New API rate limit & webhook deprecation",
    },
    {
      title: "Security & Compliance",
      icon: ShieldCheck,
      description:
        "SOC 2 Type II badges, HIPAA compliance, sub-processor vendor lists, and enterprise data residency updates.",
      example: "supabase.com/security",
      event: "Added EU Data Residency clause",
    },
    {
      title: "Homepage & Positioning",
      icon: LayoutTemplate,
      description:
        "Hero headline rewrites, value proposition pivots, target persona adjustments, and direct competitive callouts.",
      example: "posthog.com",
      event: "Hero copy pivoted from Analytics to OS",
    },
    {
      title: "Custom Deep URLs",
      icon: Compass,
      description:
        "Partner directories, documentation portals, developer sandboxes, or specialized enterprise sales funnels.",
      example: "competitor.com/partners",
      event: "Launched reseller co-sell tier",
    },
  ];

  return (
    <section
      id="surfaces"
      className="py-24 sm:py-32 relative overflow-hidden bg-[#09090B]"
    >
      {/* Background glow */}
      <div className="absolute bottom-10 right-1/4 w-[500px] h-[300px] bg-[#8655F6]/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
        <div className="text-center max-w-2xl mx-auto mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-mono font-semibold text-[#C084FC] mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8655F6]" />
            <span>WHAT WE TRACK</span>
          </div>
          <h2 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
            Every strategic surface.{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8655F6] via-[#C084FC] to-[#8655F6]">
              Fully automated.
            </span>
          </h2>
          <p className="mt-4 text-base sm:text-lg text-neutral-400 leading-relaxed">
            Competitors never send a press release when they raise prices or
            silently gate features. Motivecho continuously catalogs and monitors
            the 5 highest-leverage surfaces where strategic moves happen.
          </p>
        </div>

        {/* 5 Surfaces Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {surfaces.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className={`spotlight-card p-6 sm:p-7 rounded-2xl flex flex-col justify-between border border-white/10 ${
                  idx === 4 ? "md:col-span-2 lg:col-span-1" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#8655F6]/15 text-[#C084FC] border border-[#8655F6]/30">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-[11px] font-mono text-neutral-400 px-2 py-0.5 rounded bg-white/5 border border-white/10">
                      {item.example}
                    </span>
                  </div>

                  <h3 className="font-heading text-lg font-bold text-white mb-2">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed mb-4">
                    {item.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-white/5 flex items-center gap-2 text-xs font-mono text-emerald-300">
                  <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{item.event}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
