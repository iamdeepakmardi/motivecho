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
      <div className="max-w-md w-full bg-card border rounded-2xl p-8 shadow-sm text-center space-y-4">
        <div className="h-12 w-12 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold tracking-tight">
          Invalid Unsubscribe Link
        </h1>
        <p className="text-sm text-muted-foreground">
          No valid security token was found. If you want to manage your email
          preferences, you can log in to your account.
        </p>
        <Button asChild className="w-full">
          <Link href="/login">Go to Login</Link>
        </Button>
      </div>
    );
  }

  if (unsubscribed) {
    return (
      <div className="max-w-md w-full bg-card border rounded-2xl p-8 shadow-sm text-center space-y-4">
        <div className="h-12 w-12 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          You&apos;ve Been Unsubscribed
        </h1>
        <p className="text-sm text-muted-foreground">
          You will no longer receive automated competitive intelligence alerts
          or weekly digests from Competitor Radar.
        </p>
        <p className="text-xs text-muted-foreground pt-2">
          Changed your mind? You can re-enable notification preferences anytime
          inside your workspace settings.
        </p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/">Return to Homepage</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-md w-full bg-card border rounded-2xl p-8 shadow-sm text-center space-y-6">
      <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
        <MailX className="h-6 w-6" />
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">
          Unsubscribe from Emails
        </h1>
        <p className="text-sm text-muted-foreground">
          Confirm to stop receiving high-impact change alerts and weekly
          intelligence digest emails from Competitor Radar.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-xs text-destructive text-left">
          {error}
        </div>
      )}

      <div className="space-y-3">
        <Button
          variant="destructive"
          className="w-full"
          onClick={handleConfirmUnsubscribe}
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Unsubscribing...
            </>
          ) : (
            "Yes, Unsubscribe Me"
          )}
        </Button>

        <Button
          asChild
          variant="ghost"
          className="w-full text-muted-foreground"
        >
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" /> Cancel & Go to Home
          </Link>
        </Button>
      </div>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Suspense
        fallback={
          <div className="p-8 text-center text-sm text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-primary" />
            Loading...
          </div>
        }
      >
        <UnsubscribeContent />
      </Suspense>
    </div>
  );
}
