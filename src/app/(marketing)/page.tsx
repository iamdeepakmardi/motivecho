import { HeroRadarSection } from "@/components/marketing/HeroRadarSection";
import { SocialProofBar } from "@/components/marketing/SocialProofBar";
import { InteractiveDiffStudio } from "@/components/marketing/InteractiveDiffStudio";
import { InteractiveBentoGrid } from "@/components/marketing/InteractiveBentoGrid";
import { WorkflowStepsSection } from "@/components/marketing/WorkflowStepsSection";
import { ComparisonMatrix } from "@/components/marketing/ComparisonMatrix";
import { TestimonialsMarquee } from "@/components/marketing/TestimonialsMarquee";
import { InteractivePricingTeaser } from "@/components/marketing/InteractivePricingTeaser";
import { FAQSection } from "@/components/marketing/FAQSection";
import { BottomCTA } from "@/components/marketing/BottomCTA";

export const metadata = {
  title: "Motivecho | Autonomous Competitor Motive Intelligence & AI Battlecards",
  description:
    "Autonomous monitoring of competitor pricing shifts, positioning pivots, and feature releases. Motivecho decodes competitor motives into turnkey sales battlecards.",
};

export default function Home() {
  return (
    <div className="flex flex-col items-center bg-zinc-950 text-white overflow-hidden selection:bg-emerald-500 selection:text-zinc-950">
      {/* 1. Hero with Spotlight & AI Thinking Orb */}
      <HeroRadarSection />

      {/* 2. Live Telemetry Metric Bar & Brand Monograms */}
      <SocialProofBar />

      {/* 3. Interactive Diff & AI Battlecard Studio */}
      <InteractiveDiffStudio />

      {/* 4. Asymmetric Bento Grid with Interactive Micro-Demos */}
      <InteractiveBentoGrid />

      {/* 5. 3-Step Interactive Workflow Walkthrough */}
      <WorkflowStepsSection />

      {/* 6. Feature Comparison Matrix */}
      <ComparisonMatrix />

      {/* 7. Customer Testimonials Marquee */}
      <TestimonialsMarquee />

      {/* 8. Interactive Pricing Calculator & Tier Cards */}
      <InteractivePricingTeaser />

      {/* 9. Frequently Asked Questions Accordion */}
      <FAQSection />

      {/* 10. Aceternity-inspired Bottom CTA with Shimmer Button */}
      <BottomCTA />
    </div>
  );
}
