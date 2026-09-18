"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, CheckCircle2, Lock, ShieldCheck } from "lucide-react";

function AcceptInviteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const email = searchParams.get("email") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!token) {
      toast.error("Invalid invitation link", {
        description:
          "Please ask your workspace admin to re-send the invitation.",
      });
      return;
    }

    if (password.length < 8) {
      toast.error("Password too short", {
        description: "Password must be at least 8 characters.",
      });
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwords do not match", {
        description: "Please ensure both password entries match.",
      });
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const data = await res.json();

      if (data.success) {
        setSuccess(true);
        toast.success("Account Activated Successfully", {
          description: "You can now log in to your workspace.",
        });
      } else {
        toast.error("Activation failed", {
          description: data.error || "The invitation link may have expired.",
        });
      }
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-6 text-center">
        <h1 className="font-display text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
          Invalid Invitation Link
        </h1>
        <p className="text-neutral-500 text-xs">
          No invitation token was found in the URL. Please check the link from
          your email or contact your workspace administrator.
        </p>
        <Button
          asChild
          className="w-full h-10 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 text-xs font-medium"
        >
          <Link href="/login">Return to Sign In</Link>
        </Button>
      </div>
    );
  }

  if (success) {
    return (
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-6 text-center">
        <div className="h-10 w-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto dark:bg-emerald-950/40 dark:text-emerald-400">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
            Welcome to the Team!
          </h1>
          <p className="text-neutral-500 text-xs">
            Your account password has been established and your workspace access
            is active.
          </p>
        </div>
        <Button
          asChild
          className="w-full h-10 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 text-xs font-medium"
        >
          <Link href="/login">Sign In to Dashboard</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-6">
      <div className="space-y-1.5 text-center">
        <div className="h-10 w-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 flex items-center justify-center mx-auto mb-2">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
        </div>
        <h1 className="font-display text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
          Accept Workspace Invitation
        </h1>
        <p className="text-neutral-500 text-xs">
          {email ? (
            <>
              Joining workspace as{" "}
              <strong className="text-neutral-900 dark:text-neutral-100">
                {email}
              </strong>
              . Set your password to continue.
            </>
          ) : (
            "Set your account password to complete workspace onboarding."
          )}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label
            htmlFor="password"
            className="text-xs font-medium text-neutral-700 dark:text-neutral-300"
          >
            Create Password
          </Label>
          <div className="relative">
            <Lock className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-9 h-10 rounded-lg border-neutral-200 dark:border-neutral-800 text-sm"
              required
              minLength={8}
            />
          </div>
          <p className="text-[11px] text-neutral-400">Minimum 8 characters</p>
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="confirmPassword"
            className="text-xs font-medium text-neutral-700 dark:text-neutral-300"
          >
            Confirm Password
          </Label>
          <div className="relative">
            <Lock className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
            <Input
              id="confirmPassword"
              type="password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="pl-9 h-10 rounded-lg border-neutral-200 dark:border-neutral-800 text-sm"
              required
              minLength={8}
            />
          </div>
        </div>

        <Button
          type="submit"
          className="w-full h-10 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 text-xs font-medium dark:hover:ring-neutral-800 transition-all"
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Setting Password...
            </>
          ) : (
            "Accept Invitation & Enter"
          )}
        </Button>
      </form>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-primary" />
          Loading invitation details...
        </div>
      }
    >
      <AcceptInviteForm />
    </Suspense>
  );
}
