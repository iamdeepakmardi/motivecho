"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  MailX,
  ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [loading, setLoading] = useState(false);
  const [unsubscribed, setUnsubscribed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirmUnsubscribe = async () => {
    if (!token) {
      setError("No unsubscribe token found in URL.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/notifications/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setUnsubscribed(true);
        toast.success("Unsubscribed successfully");
      } else {
        setError(
          data.error || "Failed to unsubscribe. The link may have expired.",
        );
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="max-w-md w-full bg-white border border-neutral-200/80 rounded-2xl p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 text-center space-y-4">
        <div className="h-10 w-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto dark:bg-amber-950/40 dark:text-amber-400">
          <AlertCircle className="h-5 w-5" />
        </div>
        <h1 className="text-xl font-display font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
          Invalid Unsubscribe Link
        </h1>
        <p className="text-xs text-neutral-500 leading-relaxed">
          No valid security token was found. If you want to manage your email preferences, you can log in to your account.
        </p>
        <Button asChild className="w-full h-10 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 text-xs font-medium">
          <Link href="/login">Go to Login</Link>
        </Button>
      </div>
    );
  }

  if (unsubscribed) {
    return (
      <div className="max-w-md w-full bg-white border border-neutral-200/80 rounded-2xl p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 text-center space-y-4">
        <div className="h-10 w-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto dark:bg-emerald-950/40 dark:text-emerald-400">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <h1 className="text-2xl font-display font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
          You&apos;ve Been Unsubscribed
        </h1>
        <p className="text-xs text-neutral-500 leading-relaxed">
          You will no longer receive automated competitive intelligence alerts or weekly digests from Motivecho.
        </p>
        <p className="text-[11px] text-neutral-400 pt-1">
          Changed your mind? You can re-enable notification preferences anytime inside your workspace settings.
        </p>
        <Button asChild variant="outline" className="w-full h-10 rounded-lg border-neutral-200 bg-white hover:bg-neutral-50 text-xs text-neutral-900 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-100">
          <Link href="/">Return to Homepage</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-md w-full bg-white border border-neutral-200/80 rounded-2xl p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 text-center space-y-6">
      <div className="h-10 w-10 rounded-full bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100 flex items-center justify-center mx-auto">
        <MailX className="h-5 w-5" />
      </div>

      <div className="space-y-1.5">
        <h1 className="text-2xl font-display font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
          Unsubscribe from Emails
        </h1>
        <p className="text-xs text-neutral-500 leading-relaxed">
          Confirm to stop receiving high-impact change alerts and weekly intelligence digest emails from Motivecho.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200/80 rounded-xl text-xs text-red-700 text-left dark:bg-red-950/30 dark:border-red-800/40 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="space-y-2.5">
        <Button
          variant="destructive"
          className="w-full h-10 rounded-lg text-xs font-medium"
          onClick={handleConfirmUnsubscribe}
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
              Unsubscribing...
            </>
          ) : (
            "Yes, Unsubscribe Me"
          )}
        </Button>

        <Button
          asChild
          variant="ghost"
          className="w-full h-9 rounded-lg text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
        >
          <Link href="/">
            <ArrowLeft className="mr-2 h-3.5 w-3.5" /> Cancel & Go to Home
          </Link>
        </Button>
      </div>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-neutral-50/60 dark:bg-neutral-950 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:20px_20px] dark:bg-[radial-gradient(#262626_1px,transparent_1px)]">
      <Suspense
        fallback={
          <div className="p-8 text-center text-xs text-neutral-400">
            <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-neutral-600" />
            Loading...
          </div>
        }
      >
        <UnsubscribeContent />
      </Suspense>
    </div>
  );
}
