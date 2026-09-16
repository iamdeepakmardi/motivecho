"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const emailParam = searchParams.get("email") || "";
  const [emailInput, setEmailInput] = useState(emailParam);
  const [status, setStatus] = useState<"loading" | "success" | "error">(() =>
    token ? "loading" : "error",
  );
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function verify() {
      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });

        const data = await res.json();
        if (cancelled) return;

        if (res.ok) {
          setStatus("success");
          toast.success("Email verified!");
          setTimeout(() => router.push("/app/overview"), 2000);
        } else {
          setStatus("error");
          toast.error(data.error || "Verification failed");
        }
      } catch {
        if (!cancelled) {
          setStatus("error");
        }
      }
    }

    void verify();

    return () => {
      cancelled = true;
    };
  }, [token, router]);

  const handleResend = async () => {
    if (!emailInput.trim()) {
      toast.error("Please enter your email address to receive a new link.");
      return;
    }
    setResending(true);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Verification email sent! Please check your inbox.");
      } else {
        toast.error(data.error || "Failed to resend verification email");
      }
    } catch {
      toast.error("Failed to resend verification email");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-6 text-center">
      {status === "loading" && (
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
            Verifying your email...
          </h1>
          <p className="text-xs text-neutral-500">Please wait a moment.</p>
        </div>
      )}
      {status === "success" && (
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-medium tracking-tight text-emerald-600 dark:text-emerald-400">
            Email verified!
          </h1>
          <p className="text-xs text-neutral-500">
            Redirecting to your dashboard...
          </p>
        </div>
      )}
      {status === "error" && (
        <div className="space-y-4 max-w-sm mx-auto">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
              Verification failed
            </h1>
            <p className="text-xs text-neutral-500">
              The verification link may have expired or is invalid. Enter your email below to request a new link.
            </p>
          </div>
          <div className="space-y-2 text-left">
            <Input
              type="email"
              placeholder="name@company.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              disabled={resending}
              className="rounded-lg border-neutral-200 dark:border-neutral-800 text-sm h-10"
            />
          </div>
          <Button
            onClick={handleResend}
            disabled={resending}
            className="w-full h-10 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 text-xs font-medium dark:hover:ring-neutral-800 transition-all"
          >
            {resending ? "Sending..." : "Resend verification email"}
          </Button>
          <div className="pt-2 text-center">
            <Link
              href="/login"
              className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:underline"
            >
              Return to login
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center text-muted-foreground">Loading...</div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
