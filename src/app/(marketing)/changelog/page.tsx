import { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Zap, Shield, Globe } from "lucide-react";

export const metadata: Metadata = {
  title: "Changelog | Competitor Radar",
  description: "Product updates, new features, and improvements shipped to Competitor Radar.",
};

const entries = [
  {
    version: "v1.4.0",
    date: "September 2026",
    title: "Upstash Redis Rate Limiting & Enterprise Security Hardening",
    description: "Added distributed sliding-window rate limiting, token-version session revocation, and automated DDL migrations.",
    badge: "Security",
    icon: Shield,
    highlights: [
      "Sub-millisecond global sliding window rate limiter backed by Upstash Redis REST API.",
      "Strict-Transport-Security (HSTS) and comprehensive HTTP security headers.",
      "Granular workspace RBAC isolating tenant operations from platform administration.",
      "Automated email verification resend flow with dedicated failure recovery.",
    ],
  },
  {
    version: "v1.3.0",
    date: "August 2026",
    title: "Full-Page Visual Diff Engine & Radar Vault",
    description: "Capture and side-by-side compare high-resolution full-site screenshots across historical checkpoints.",
    badge: "Core Platform",
    icon: Zap,
    highlights: [
      "Dual-mode interactive visual diff viewer: split-view slider and side-by-side mode.",
      "Global Radar Vault tracking autonomous website snapshots across industry leaders.",
      "Supabase S3-compatible cloud object storage integration with WebP screenshot compression.",
      "Customizable crawl frequency per competitor: hourly, daily, or weekly intervals.",
    ],
  },
  {
    version: "v1.2.0",
    date: "July 2026",
    title: "Gemini 2.0 Strategic AI Insights & Executive PDF Briefs",
    description: "Autonomous synthesis of positioning shifts, pricing tier revisions, and counter-positioning tactics.",
    badge: "AI Engine",
    icon: Sparkles,
    highlights: [
      "Gemini 2.0 Flash integration delivering immediate competitive impact assessments.",
      "Executive PDF and HTML briefs formatted for board and product marketing presentations.",
      "Automated opportunity vs. threat categorization with strategic counter-actions.",
      "Multi-channel instant alerts via Resend email, Slack webhooks, and Discord webhooks.",
    ],
  },
];

export default function ChangelogPage() {
  return (
    <div className="container max-w-4xl mx-auto py-16 md:py-24 px-4">
      <div className="space-y-4 mb-12 pb-6 border-b">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
          <Globe className="h-3.5 w-3.5" />
          Product Releases
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight">
          Changelog
        </h1>
        <p className="text-lg text-muted-foreground">
          Follow the latest features, engine enhancements, and security updates shipped to Competitor Radar.
        </p>
      </div>

      <div className="space-y-12">
        {entries.map((entry) => (
          <article
            key={entry.version}
            className="relative pl-8 before:absolute before:left-0 before:top-2 before:bottom-0 before:w-px before:bg-border"
          >
            <div className="absolute -left-3 top-1.5 h-6 w-6 rounded-full bg-background border-2 border-primary flex items-center justify-center">
              <div className="h-2 w-2 rounded-full bg-primary" />
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-sm font-semibold text-primary">
                  {entry.version}
                </span>
                <span className="text-xs text-muted-foreground">
                  {entry.date}
                </span>
                <Badge variant="outline" className="text-xs">
                  {entry.badge}
                </Badge>
              </div>

              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                {entry.title}
              </h2>

              <p className="text-muted-foreground text-sm leading-relaxed">
                {entry.description}
              </p>

              <ul className="space-y-2 pt-2">
                {entry.highlights.map((h, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm text-muted-foreground"
                  >
                    <span className="text-primary font-bold">•</span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
