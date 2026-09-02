import { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, MapPin, Briefcase, Sparkles, Shield, Cpu } from "lucide-react";

export const metadata: Metadata = {
  title: "Careers | Competitor Radar",
  description: "Join us in building the next generation of autonomous competitive intelligence.",
};

const openRoles = [
  {
    title: "Senior Full-Stack Engineer (Edge & Cloudflare)",
    department: "Engineering",
    location: "Remote (Global)",
    type: "Full-time",
    description:
      "Help architect our Cloudflare Workers crawler cluster, distributed diff pipeline, and Next.js SaaS platform.",
  },
  {
    title: "AI / LLM Systems Engineer",
    department: "Machine Learning",
    location: "Remote (US / Europe / APAC)",
    type: "Full-time",
    description:
      "Design few-shot semantic difference synthesis, visual screenshot embeddings, and automated competitive battlecards.",
  },
  {
    title: "Product Marketing & Competitive Strategist",
    department: "Growth",
    location: "Remote",
    type: "Full-time",
    description:
      "Lead our market intelligence playbooks and help enterprise product marketing managers leverage real-time radar data.",
  },
];

export default function CareersPage() {
  return (
    <div className="container max-w-5xl mx-auto py-16 md:py-24 px-4">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-4 mb-16">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
          <Sparkles className="h-3.5 w-3.5" />
          We&apos;re Hiring
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight">
          Help teams navigate competitive landscapes with clarity
        </h1>
        <p className="text-lg text-muted-foreground leading-relaxed">
          We&apos;re building autonomous systems that transform web noise into high-fidelity, actionable strategic intelligence.
        </p>
      </div>

      {/* Values Grid */}
      <div className="grid sm:grid-cols-3 gap-6 mb-20">
        <div className="p-6 rounded-xl border bg-card/50 space-y-3">
          <Cpu className="h-6 w-6 text-primary" />
          <h3 className="font-semibold text-lg">Speed & Autonomy</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            We move rapidly, automate relentlessly, and empower every engineer to ship end-to-end features directly to users.
          </p>
        </div>

        <div className="p-6 rounded-xl border bg-card/50 space-y-3">
          <Shield className="h-6 w-6 text-emerald-500" />
          <h3 className="font-semibold text-lg">Uncompromising Quality</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            From sub-second edge diffs to military-grade multi-tenancy, we hold our code and customer trust to the highest standard.
          </p>
        </div>

        <div className="p-6 rounded-xl border bg-card/50 space-y-3">
          <Sparkles className="h-6 w-6 text-amber-500" />
          <h3 className="font-semibold text-lg">Remote-First Culture</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Work from wherever you are most productive. We evaluate output and impact, not hours at a desk.
          </p>
        </div>
      </div>

      {/* Open Roles */}
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Open Positions</h2>
          <p className="text-sm text-muted-foreground">
            Explore our open roles and find your next challenge.
          </p>
        </div>

        <div className="space-y-4">
          {openRoles.map((role, idx) => (
            <div
              key={idx}
              className="p-6 rounded-xl border bg-card hover:bg-muted/40 transition-colors flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-lg">{role.title}</h3>
                  <Badge variant="secondary" className="text-xs">
                    {role.department}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground max-w-2xl">
                  {role.description}
                </p>
                <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {role.location}
                  </span>
                  <span className="flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5" />
                    {role.type}
                  </span>
                </div>
              </div>

              <Button asChild variant="outline" className="shrink-0 gap-2">
                <Link href="/contact">
                  Apply Now
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
