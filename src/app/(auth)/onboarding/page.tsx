"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppStore } from "@/lib/mock-data/store";
import { Checkbox } from "@/components/ui/checkbox";

export default function Onboarding() {
  const router = useRouter();
  const { completeOnboarding } = useAppStore();
  const [step, setStep] = useState(1);

  const handleNext = () => setStep(2);
  const handleFinish = () => {
    completeOnboarding();
    router.push("/app/overview");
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
            <Input id="companyName" placeholder="Acme Inc." />
          </div>
          <div className="space-y-2">
            <Label htmlFor="industry">Industry</Label>
            <Input id="industry" placeholder="B2B SaaS" />
          </div>
          <Button onClick={handleNext} className="w-full mt-4">
            Continue
          </Button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Select some known competitors to start tracking</Label>
              <div className="space-y-3 mt-4 border rounded-md p-4 bg-card">
                {["Linear", "Notion", "HubSpot", "Figma"].map((comp) => (
                  <div key={comp} className="flex items-center space-x-2">
                    <Checkbox id={`comp-${comp}`} defaultChecked />
                    <label
                      htmlFor={`comp-${comp}`}
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      {comp}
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
            >
              Back
            </Button>
            <Button onClick={handleFinish} className="w-full">
              Complete Setup
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
