import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Sparkles } from "lucide-react";

export const metadata = {
  title: "Pricing Plans | Competitor Radar",
  description:
    "Simple, transparent pricing for 24/7 autonomous competitive intelligence and visual change tracking.",
};

const tiers = [
  {
    name: "Starter",
    price: "$0",
    interval: "forever",
    description:
      "Essential competitor tracking for founders and solo product managers.",
    features: [
      "Up to 3 Competitor Domains",
      "Daily Automated Scans",
      "Text & Headline Diffing",
      "Email Change Notifications",
      "Community Strategy Discord",
    ],
    popular: false,
    cta: "Start Free",
    href: "/signup",
  },
  {
    name: "Pro Intelligence",
    price: "$49",
    interval: "per month",
    description:
      "High-frequency scans with full-page visual diffs and AI analysis.",
    features: [
      "Up to 15 Competitor Domains",
      "Hourly Automated Crawls",
      "Full-Page WebP Screenshots",
      "Gemini 2.0 AI Change Insights",
      "Executive PDF Intelligence Reports",
      "Slack & Discord Webhook Alerts",
      "Full 1-Year Radar Vault History",
    ],
    popular: true,
    cta: "Get Started with Pro",
    href: "/signup",
  },
  {
    name: "Enterprise Custom",
    price: "$199",
    interval: "per month",
    description:
      "Dedicated crawler infrastructure, multi-seat workspaces, and SLAs.",
    features: [
      "Unlimited Tracked Competitors",
      "15-Minute Priority Crawler Queue",
      "Multi-Tenant Team Member Roles",
      "Custom Enterprise Webhooks",
      "Dedicated Proxy IP Pools",
      "Custom DOM Element Selectors",
      "Dedicated Strategy Support SLA",
    ],
    popular: false,
    cta: "Contact Sales",
    href: "/contact",
  },
];

export default function Pricing() {
  return (
    <div className="container max-w-6xl mx-auto py-20 px-4">
      <div className="text-center space-y-4 mb-16 max-w-2xl mx-auto">
        <Badge
          variant="outline"
          className="px-3 py-1 text-xs border-primary/30 text-primary"
        >
          Transparent Intelligence Pricing
        </Badge>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
          Never miss a competitor pivot again
        </h1>
        <p className="text-muted-foreground text-base md:text-lg">
          Start for free with daily automated monitoring. Upgrade when your
          product and sales teams require hourly alerts.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-8 items-stretch">
        {tiers.map((tier) => (
          <Card
            key={tier.name}
            className={`flex flex-col relative transition-all duration-200 ${
              tier.popular
                ? "border-primary shadow-lg shadow-primary/5 ring-1 ring-primary"
                : "border-border shadow-sm hover:border-border/80"
            }`}
          >
            {tier.popular && (
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                <Badge className="bg-primary text-primary-foreground font-semibold text-xs px-3 py-0.5 shadow-sm gap-1">
                  <Sparkles className="h-3 w-3" /> Most Popular
                </Badge>
              </div>
            )}

            <CardHeader className="pb-4">
              <CardTitle className="text-xl font-bold">{tier.name}</CardTitle>
              <div className="flex items-baseline gap-1 mt-2">
                <span className="text-4xl font-extrabold tracking-tight">
                  {tier.price}
                </span>
                <span className="text-xs text-muted-foreground font-medium">
                  /{tier.interval}
                </span>
              </div>
              <CardDescription className="text-xs mt-2 leading-relaxed">
                {tier.description}
              </CardDescription>
            </CardHeader>

            <CardContent className="flex-1 space-y-3 pt-2">
              <div className="text-xs font-semibold text-foreground uppercase tracking-wider mb-2">
                What&apos;s Included:
              </div>
              {tier.features.map((feature, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 text-xs text-muted-foreground"
                >
                  <Check className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span className="leading-snug">{feature}</span>
                </div>
              ))}
            </CardContent>

            <CardFooter className="pt-4 border-t">
              <Button
                asChild
                className="w-full font-medium"
                variant={tier.popular ? "default" : "outline"}
              >
                <Link href={tier.href}>{tier.cta}</Link>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
