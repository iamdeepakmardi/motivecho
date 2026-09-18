"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, CheckCircle2 } from "lucide-react";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();
      if (data.success) {
        setSubmitted(true);
        toast.success("Instructions dispatched", {
          description: data.message || `Check ${email} for a link to reset your password.`,
        });
      } else {
        toast.error("Request failed", {
          description: data.error || "Could not process password reset.",
        });
      }
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="font-display text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
          Reset password
        </h1>
        <p className="text-neutral-500 text-xs">
          Enter your email address and we&apos;ll send you a link to reset your password.
        </p>
      </div>

      {submitted ? (
        <div className="p-6 bg-neutral-50/60 border border-neutral-200/80 rounded-xl text-center space-y-4 dark:bg-neutral-900/40 dark:border-neutral-800">
          <div className="h-10 w-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto dark:bg-emerald-950/40 dark:text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-medium text-sm text-neutral-900 dark:text-neutral-100">Check your inbox</h3>
            <p className="text-xs text-neutral-500">
              We&apos;ve sent a password reset link to <strong className="text-neutral-900 dark:text-neutral-100">{email}</strong>.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSubmitted(false)}
            className="w-full text-xs rounded-lg border-neutral-200 bg-white hover:bg-neutral-50 dark:bg-neutral-900 dark:border-neutral-800"
          >
            Try another email
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Work Email
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="m@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
                Sending link...
              </>
            ) : (
              "Send reset link"
            )}
          </Button>
        </form>
      )}

      <div className="text-center text-xs text-neutral-500 pt-1">
        <Link
          href="/login"
          className="font-medium text-neutral-900 dark:text-neutral-100 hover:underline"
        >
          Back to login
        </Link>
      </div>
    </div>
  );
}
