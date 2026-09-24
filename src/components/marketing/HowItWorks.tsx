import { Globe, Filter, BrainCircuit } from "lucide-react";

export function HowItWorks() {
  const steps = [
    {
      step: "01",
      icon: Globe,
      title: "Add Competitor Domain",
      description:
        "Input any competitor website. Our autonomous Cloudflare crawler discovers pricing tables, changelogs, terms, and security pages with zero setup.",
    },
    {
      step: "02",
      icon: Filter,
      title: "Noise-Suppressed Diff Filter",
      description:
        "Our Jaccard similarity and structural token filters eliminate 97% of false positives — suppressing cookie banners, rotating carousels, and date stamps.",
    },
    {
      step: "03",
      icon: BrainCircuit,
      title: "Motive Decoded & Battlecards",
      description:
        "When meaningful changes occur, Google Gemini 2.0 Flash calculates a threat score, decodes why the competitor moved, and generates objection-handling scripts for your sales team.",
    },
  ];

  return (
    <section
      id="how-it-works"
      className="border-t border-neutral-200/80 bg-neutral-50/50 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-neutral-200 text-xs font-mono font-semibold text-neutral-700 mb-3 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>THE 3-STEP PIPELINE</span>
          </div>
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl">
            From silent webpage edits to instant sales advantage.
          </h2>
          <p className="mt-4 text-base text-neutral-600 sm:text-lg">
            Stop checking competitor sites manually. Motivecho automates
            continuous reconnaissance from raw DOM capture to executive
            battlecards.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative rounded-2xl border border-neutral-200/80 bg-white p-7 sm:p-8 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-900 border border-neutral-200">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-neutral-400">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-neutral-900 tracking-tight mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-neutral-600 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
