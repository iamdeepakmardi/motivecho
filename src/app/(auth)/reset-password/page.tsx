"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, CheckCircle2, Lock } from "lucide-react";

function ResetPasswordForm() {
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
      toast.error("Invalid reset link", {
        description: "Please request a new password reset link.",
      });
      return;
    }

    if (password.length < 8) {
      toast.error("Password too short", {
        description: "Password must be at least 8 characters.",
      });
      return;
    }
    if (!/[A-Z]/.test(password)) {
      toast.error("Password weak", {
        description: "Password must contain at least one uppercase letter.",
      });
      return;
    }
    if (!/[0-9]/.test(password)) {
      toast.error("Password weak", {
        description: "Password must contain at least one number.",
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
        toast.success("Password Reset Successful", {
          description: "You can now log in with your new password.",
        });
      } else {
        toast.error("Password reset failed", {
          description: data.error || "Reset link may have expired.",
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
          Invalid Reset Link
        </h1>
        <p className="text-neutral-500 text-xs">
          No valid password reset token was found in the URL. Please request a
          new one.
        </p>
        <Button
          asChild
          className="w-full h-10 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 text-xs font-medium"
        >
          <Link href="/forgot-password">Request Reset Link</Link>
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
            Password Reset Complete
          </h1>
          <p className="text-neutral-500 text-xs">
            Your password has been successfully updated. You can now sign in to
            your workspace.
          </p>
        </div>
        <Button
          asChild
          className="w-full h-10 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 text-xs font-medium"
        >
          <Link href="/login">Proceed to Sign In</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-6">
      <div className="space-y-1.5 text-center">
        <div className="h-10 w-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 flex items-center justify-center mx-auto mb-2">
          <Lock className="h-4 w-4" />
        </div>
        <h1 className="font-display text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
          Set New Password
        </h1>
        <p className="text-neutral-500 text-xs">
          {email
            ? `Enter a new password for ${email}`
            : "Enter your new password below."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label
            htmlFor="new-password"
            className="text-xs font-medium text-neutral-700 dark:text-neutral-300"
          >
            New Password
          </Label>
          <Input
            id="new-password"
            type="password"
            placeholder="At least 6 characters"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            className="rounded-lg border-neutral-200 dark:border-neutral-800 text-sm h-10"
          />
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="confirm-password"
            className="text-xs font-medium text-neutral-700 dark:text-neutral-300"
          >
            Confirm New Password
          </Label>
          <Input
            id="confirm-password"
            type="password"
            placeholder="Re-enter password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={loading}
            className="rounded-lg border-neutral-200 dark:border-neutral-800 text-sm h-10"
          />
        </div>

        <Button
          type="submit"
          className="w-full h-10 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 text-xs font-medium dark:hover:ring-neutral-800 transition-all"
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Updating Password...
            </>
          ) : (
            "Reset Password"
          )}
        </Button>
      </form>

      <div className="text-center text-xs text-neutral-500 pt-1">
        <Link
          href="/login"
          className="font-medium text-neutral-900 dark:text-neutral-100 hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[250px]">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
