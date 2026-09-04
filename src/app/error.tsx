"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
    console.error("[App Error Boundary caught exception]:", error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
      <div className="h-16 w-16 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center mb-6 shadow-sm">
        <AlertTriangle className="h-8 w-8 text-destructive" />
      </div>

      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-destructive/10 text-destructive border border-destructive/20 text-xs font-mono mb-4">
        SYSTEM EXCEPTION CAUGHT
      </div>

      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-3">
        Something went wrong
      </h1>

      <p className="max-w-md text-sm text-muted-foreground mb-8 leading-relaxed">
        An unexpected error interrupted the active view. Our automated telemetry
        has captured this event.
      </p>

      {process.env.NODE_ENV !== "production" && error.message && (
        <div className="max-w-lg mb-8 p-3 rounded-lg bg-muted/60 border text-xs font-mono text-muted-foreground text-left overflow-x-auto">
          {error.message}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <Button onClick={() => reset()} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Try Again
        </Button>
        <Button asChild variant="outline">
          <Link href="/app/overview" className="gap-2">
            <Home className="h-4 w-4" /> Return to Dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}
