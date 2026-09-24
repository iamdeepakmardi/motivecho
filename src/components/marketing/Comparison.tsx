import { Check, X, Sparkles, Shield, AlertTriangle } from "lucide-react";

export function Comparison() {
  const features = [
    {
      capability: "Noise Suppression",
      generic:
        "Pixel-only diffs (90%+ false alarms from cookie banners, dates)",
      enterprise: "Manual analyst review (slow, days of latency)",
      motivecho: "Jaccard similarity + DOM AST filter (97% noise eliminated)",
      highlight: true,
    },
    {
      capability: "Strategic Motive Decoding",
      generic: "None (leaves team guessing why competitor moved)",
      enterprise: "Human analyst summaries weeks later",
      motivecho: "Instant Google Gemini 2.0 Flash strategic analysis",
      highlight: true,
    },
    {
      capability: "Sales Counter-Scripts",
      generic: "None (zero sales enablement)",
      enterprise: "Complex static battlecard libraries",
      motivecho: "Automated objection-handling battlecards dispatched to Slack",
      highlight: true,
    },
    {
      capability: "Anti-Bot Stealth Crawling",
      generic: "Frequently blocked by Cloudflare & React SPAs",
      enterprise: "Heavy bespoke scrapers requiring upkeep",
      motivecho: "Cloudflare Workers isolated stealth Puppeteer browser",
      highlight: false,
    },
    {
      capability: "Radar Vault Instant Backfill",
      generic: "Zero historical data (cold start from day 1)",
      enterprise: "Lengthy multi-month onboarding",
      motivecho: "Retroactive historical diffs unlocked immediately",
      highlight: true,
    },
    {
      capability: "Pricing & Commitment",
      generic: "$10 – $50/mo for basic page pings",
      enterprise: "$15,000+ / year with mandatory annual contracts",
      motivecho: "From $42 / month &bull; Yearly at $510 &bull; Cancel anytime",
      highlight: true,
    },
  ];

  return (
    <section
      id="compare"
      className="py-24 sm:py-32 relative overflow-hidden bg-[#09090B]"
    >
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-[#8655F6]/10 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-mono font-semibold text-[#C084FC] mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8655F6]" />
            <span>HOW WE COMPARE</span>
          </div>
          <h2 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
            Why Motivecho is{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8655F6] via-[#C084FC] to-[#8655F6]">
              fundamentally different.
            </span>
          </h2>
          <p className="mt-4 text-base sm:text-lg text-neutral-400 leading-relaxed">
            Generic website watchers overwhelm you with noisy alerts. Enterprise
            platforms cost $15k+/year and require full-time admins. Motivecho
            gives growing software teams instant strategic clarity for $42/mo.
          </p>
        </div>

        {/* Comparison Table */}
        <div className="glass-panel-elevated rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-white/10 bg-black/60 text-xs uppercase font-mono">
                  <th className="py-4 px-6 text-neutral-400 font-semibold w-1/4">
                    Capability
                  </th>
                  <th className="py-4 px-6 text-neutral-400 font-medium w-1/4">
                    Generic Scrapers
                  </th>
                  <th className="py-4 px-6 text-neutral-400 font-medium w-1/4">
                    Enterprise Comp-Intel
                  </th>
                  <th className="py-4 px-6 bg-[#8655F6]/15 border-l border-r border-[#8655F6]/30 text-white font-bold w-1/4 relative">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-heading font-bold text-[#C084FC]">
                        Motivecho
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#8655F6] text-white text-[10px] font-sans font-bold">
                        RECOMMENDED
                      </span>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs sm:text-sm">
                {features.map((item, idx) => (
                  <tr
                    key={item.capability}
                    className={idx % 2 === 0 ? "bg-white/[0.02]" : ""}
                  >
                    <td className="py-4 px-6 font-semibold text-white">
                      {item.capability}
                    </td>
                    <td className="py-4 px-6 text-neutral-400">
                      <div className="flex items-start gap-2">
                        <X className="h-4 w-4 text-neutral-500 shrink-0 mt-0.5" />
                        <span>{item.generic}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-neutral-400">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-500/70 shrink-0 mt-0.5" />
                        <span>{item.enterprise}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 bg-[#8655F6]/10 border-l border-r border-[#8655F6]/20 font-medium text-white">
                      <div className="flex items-start gap-2 text-purple-100">
                        <Check className="h-4 w-4 text-[#8655F6] shrink-0 mt-0.5" />
                        <span>{item.motivecho}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
