import { DubHero } from "@/components/marketing/DubHero";
import { DubLogoCloud } from "@/components/marketing/DubLogoCloud";
import { AceternityDiffSection } from "@/components/marketing/AceternityDiffSection";
import { MonitoredSurfacesSection } from "@/components/marketing/MonitoredSurfacesSection";
import { DubFeatureShowcase } from "@/components/marketing/DubFeatureShowcase";
import { DubTestimonials } from "@/components/marketing/DubTestimonials";
import { CompetitiveComparisonSection } from "@/components/marketing/CompetitiveComparisonSection";
import { DubPricing } from "@/components/marketing/DubPricing";
import { DubFAQ } from "@/components/marketing/DubFAQ";
import { DubBottomCTA } from "@/components/marketing/DubBottomCTA";

export const metadata = {
  title: "Motivecho | Know What Your Competitors Are Doing Before Your Next Demo",
  description:
    "Motivecho monitors competitor pricing, packaging, and positioning 24/7. When rivals make a stealth move, you get a decoded motive briefing and a ready-to-use sales counter-script — before your prospect does.",
};

export default function Home() {
  return (
    <div className="flex flex-col bg-white text-neutral-900 overflow-hidden">
      {/* 1. Dub Interactive Hero with Live Telemetry, Motive Reasoner & Sales Battlecard preview */}
      <DubHero />

      {/* 2. Modern Tech Ecosystem Cloud */}
      <DubLogoCloud />

      {/* 3. Interactive Before / After Pricing Diff Engine with Drag Slider */}
      <AceternityDiffSection />

      {/* 4. 24/7 Monitored Competitor Surfaces Grid */}
      <MonitoredSurfacesSection />

      {/* 5. 3-Step Interactive Workflow: Autonomous Crawl -> Motive Vectorization -> Turnkey Battlecards */}
      <DubFeatureShowcase />

      {/* 6. Executive Spotlight & Customer Testimonials */}
      <DubTestimonials />

      {/* 7. Side-by-Side Competitive Advantage Matrix */}
      <CompetitiveComparisonSection />

      {/* 8. Clean Light Pricing Table with Annual / Monthly Toggle */}
      <DubPricing />

      {/* 9. Frequently Asked Questions Accordion */}
      <DubFAQ />

      {/* 10. Curved Bottom CTA Banner */}
      <DubBottomCTA />
    </div>
  );
}

