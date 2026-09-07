import { Badge } from "@/components/ui/badge";
import { PricingTable } from "@/components/marketing/PricingTable";

export const metadata = {
  title: "Pricing Plans — Free & Pro Intelligence | Competitor Radar",
  description:
    "Simple, transparent pricing for 24/7 autonomous competitor tracking. Start free or upgrade to Pro with 50% discount.",
};

export default function PricingPage() {
  return (
    <div className="container max-w-6xl mx-auto py-20 px-4">
      <div className="text-center space-y-4 mb-16 max-w-2xl mx-auto">
        <Badge
          variant="outline"
          className="px-3 py-1 text-xs border-primary/30 text-primary"
        >
          Simple 2-Tier Pricing
        </Badge>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
          Never miss a competitor pivot again
        </h1>
        <p className="text-muted-foreground text-base md:text-lg">
          Start for free with daily automated monitoring. Upgrade to Pro for hourly visual alerts, AI dossiers, and full 1-year historical vault access.
        </p>
      </div>

      <PricingTable />
    </div>
  );
}
