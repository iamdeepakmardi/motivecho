"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppStore } from "@/lib/mock-data/store";
import { toast } from "sonner";
import { Loader2, Sparkles } from "lucide-react";

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const plan = searchParams.get("plan") === "pro" ? "pro" : "free";
  const { login, syncFromBackend } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password) {
      toast.error("Please fill in all required fields.");
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (!/[A-Z]/.test(password)) {
      toast.error("Password must contain at least one uppercase letter.");
      return;
    }
    if (!/[0-9]/.test(password)) {
      toast.error("Password must contain at least one number.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          companyName,
          password,
          plan,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        toast.error("Signup failed", {
          description: data.error || "Could not complete account creation.",
        });
        setLoading(false);
        return;
      }

      login();
      await syncFromBackend();
      toast.success("Account created successfully!", {
        description: "Welcome to Motivecho.",
      });
      router.push("/onboarding");
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-6">
      <div className="space-y-1.5 text-center">
        {plan === "pro" && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-mono font-medium mb-1 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
            <Sparkles className="h-3 w-3 text-amber-600 dark:text-amber-400" />
            <span>14-Day Pro Free Trial</span>
          </div>
        )}
        <h1 className="font-display text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
          Create an account
        </h1>
        <p className="text-neutral-500 text-xs">
          {plan === "pro"
            ? "Get started with 14 days of Pro competitor intelligence"
            : "Get started with automated competitor intelligence"}
        </p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Full Name
          </Label>
          <Input
            id="name"
            placeholder="Jane Doe"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={loading}
            className="rounded-lg border-neutral-200 dark:border-neutral-800 text-sm h-10"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Work Email
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="jane@company.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
            className="rounded-lg border-neutral-200 dark:border-neutral-800 text-sm h-10"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="company" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Company / Organization Name
          </Label>
          <Input
            id="company"
            placeholder="Acme Inc."
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            disabled={loading}
            className="rounded-lg border-neutral-200 dark:border-neutral-800 text-sm h-10"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Password (min. 8 characters)
          </Label>
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            className="rounded-lg border-neutral-200 dark:border-neutral-800 text-sm h-10"
          />
          <p className="text-[11px] text-neutral-400">
            Must contain at least 8 characters, 1 uppercase letter, and 1 number.
          </p>
        </div>
        <Button
          type="submit"
          className="w-full h-10 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 text-xs font-medium dark:hover:ring-neutral-800 transition-all"
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Creating workspace...
            </>
          ) : plan === "pro" ? (
            "Start 14-Day Pro Trial"
          ) : (
            "Start Free Monitoring"
          )}
        </Button>
      </form>
      <div className="text-center text-xs text-neutral-500 pt-1">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-neutral-900 dark:text-neutral-100 hover:underline"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}

export default function Signup() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-8 text-center text-sm text-neutral-500 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800">
          Loading signup...
        </div>
      }
    >
      <SignupForm />
    </Suspense>
  );
}
