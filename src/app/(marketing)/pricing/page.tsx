import { Badge } from "@/components/ui/badge";
import { PricingTable } from "@/components/marketing/PricingTable";

export const metadata = {
  title: "Pricing Architecture — Market Intelligence & Sales Battlecards | Motivecho",
  description:
    "Predict competitor intent and arm your sales team with turnkey battlecards. Transparent pricing from Starter to Enterprise.",
};

export default function PricingPage() {
  return (
    <div className="container max-w-7xl mx-auto py-20 px-4">
      <div className="text-center space-y-4 mb-16 max-w-2xl mx-auto">
        <Badge
          variant="outline"
          className="px-3 py-1 text-xs border-primary/30 text-primary"
        >
          Market Intelligence & Sales Enablement
        </Badge>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
          Never lose a deal to a competitor pivot again
        </h1>
        <p className="text-muted-foreground text-base md:text-lg">
          Decode competitor motives into turnkey sales battlecards. Stream real-time objection scripts directly into your team&apos;s Slack and CRM.
        </p>
      </div>

      <PricingTable />
    </div>
  );
}
