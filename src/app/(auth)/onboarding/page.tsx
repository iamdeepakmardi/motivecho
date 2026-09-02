"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppStore } from "@/lib/mock-data/store";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

const SUGGESTED_COMPETITORS = [
  { name: "Linear", domain: "linear.app" },
  { name: "Notion", domain: "notion.so" },
  { name: "HubSpot", domain: "hubspot.com" },
  { name: "Figma", domain: "figma.com" },
];

export default function Onboarding() {
  const router = useRouter();
  const { completeOnboarding } = useAppStore();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("");
  const [selected, setSelected] = useState<Set<string>>(
    new Set(SUGGESTED_COMPETITORS.map((c) => c.domain)),
  );

  const toggleCompetitor = (domain: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(domain)) next.delete(domain);
      else next.add(domain);
      return next;
    });
  };

  const handleFinish = async () => {
    if (!companyName.trim() || !industry.trim()) {
      toast.error("Please fill in company name and industry");
      return;
    }

    const competitors = SUGGESTED_COMPETITORS.filter((c) =>
      selected.has(c.domain),
    );

    if (competitors.length === 0) {
      toast.error("Select at least one competitor to track");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName, industry, competitors }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to complete onboarding");
        return;
      }

      completeOnboarding();
      toast.success("Workspace set up! Starting first scans...");
      router.push("/app/overview");
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center mb-8">
        <h1 className="text-3xl font-bold tracking-tight">
          {step === 1
            ? "Tell us about your company"
            : "Who are your top competitors?"}
        </h1>
        <p className="text-muted-foreground text-sm">Step {step} of 2</p>
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="companyName">Company Name</Label>
            <Input
              id="companyName"
              placeholder="Acme Inc."
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="industry">Industry</Label>
            <Input
              id="industry"
              placeholder="B2B SaaS"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
            />
          </div>
          <Button
            onClick={() => {
              if (!companyName.trim() || !industry.trim()) {
                toast.error("Please fill in both fields");
                return;
              }
              setStep(2);
            }}
            className="w-full mt-4"
          >
            Continue
          </Button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Select competitors to start tracking</Label>
              <div className="space-y-3 mt-4 border rounded-md p-4 bg-card">
                {SUGGESTED_COMPETITORS.map((comp) => (
                  <div key={comp.domain} className="flex items-center space-x-2">
                    <Checkbox
                      id={`comp-${comp.domain}`}
                      checked={selected.has(comp.domain)}
                      onCheckedChange={() => toggleCompetitor(comp.domain)}
                    />
                    <label
                      htmlFor={`comp-${comp.domain}`}
                      className="text-sm font-medium leading-none"
                    >
                      {comp.name}{" "}
                      <span className="text-muted-foreground">
                        ({comp.domain})
                      </span>
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="flex gap-4">
            <Button
              variant="outline"
              onClick={() => setStep(1)}
              className="w-full"
              disabled={loading}
            >
              Back
            </Button>
            <Button
              onClick={handleFinish}
              className="w-full"
              disabled={loading}
            >
              {loading ? "Setting up..." : "Complete Setup"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
