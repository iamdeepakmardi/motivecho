import { Globe, Filter, BrainCircuit, ArrowRight } from "lucide-react";

export function HowItWorks() {
  const steps = [
    {
      step: "01",
      icon: Globe,
      title: "Add Competitor Domain",
      description:
        "Input any competitor website. Our autonomous Cloudflare crawler automatically discovers pricing tables, changelogs, terms, and security surfaces with zero manual selector setup.",
      highlight: "Autonomous Discovery",
    },
    {
      step: "02",
      icon: Filter,
      title: "Noise-Suppressed Diff Filter",
      description:
        "Our Jaccard similarity and structural token filters eliminate 97% of false positives — suppressing cookie banners, rotating carousels, timestamp shifts, and styling noise.",
      highlight: "97% Noise Eliminated",
    },
    {
      step: "03",
      icon: BrainCircuit,
      title: "Motive Decoded & Battlecards",
      description:
        "When meaningful changes occur, Google Gemini 2.0 Flash calculates a threat score, decodes why the competitor moved, and generates objection-handling scripts for your sales team.",
      highlight: "Instant Sales Advantage",
    },
  ];

  return (
    <section
      id="how-it-works"
      className="py-24 sm:py-32 relative overflow-hidden bg-[#09090B]"
    >
      {/* Background radial highlight */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-[#8655F6]/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 relative z-10">
        <div className="mx-auto max-w-2xl text-center mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-mono font-semibold text-[#C084FC] mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8655F6]" />
            <span>THE 3-STEP PIPELINE</span>
          </div>
          <h2 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
            From silent webpage edits to{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8655F6] via-[#C084FC] to-[#8655F6]">
              instant sales advantage.
            </span>
          </h2>
          <p className="mt-4 text-base sm:text-lg text-neutral-400 leading-relaxed">
            Stop checking competitor sites manually. Motivecho automates
            continuous reconnaissance from raw DOM capture to executive
            battlecards.
          </p>
        </div>

        {/* 3 Step Spotlight Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="spotlight-card p-8 rounded-2xl flex flex-col justify-between group border border-white/10"
              >
                <div>
                  <div className="flex items-center justify-between mb-8">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#8655F6]/15 text-[#C084FC] border border-[#8655F6]/30 shadow-[0_0_15px_rgba(134,85,246,0.25)] group-hover:scale-105 transition-transform">
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="font-mono text-sm font-bold text-[#8655F6] px-2.5 py-1 rounded-full bg-white/5 border border-white/10">
                      STEP {item.step}
                    </span>
                  </div>

                  <h3 className="font-heading text-xl font-bold text-white tracking-tight mb-3 group-hover:text-[#C084FC] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm text-neutral-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="mt-8 pt-4 border-t border-white/5 flex items-center justify-between text-xs font-mono text-neutral-400">
                  <span className="text-neutral-500">{item.highlight}</span>
                  <span className="text-[#8655F6] group-hover:translate-x-1 transition-transform inline-flex items-center">
                    &rarr;
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
