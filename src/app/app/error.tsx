"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw, LayoutDashboard } from "lucide-react";
import Link from "next/link";

export default function AppSegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
    console.error("[Dashboard Segment Error]:", error);
  }, [error]);

  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center border rounded-xl bg-card/40 my-6">
      <div className="h-12 w-12 rounded-xl bg-destructive/10 border border-destructive/20 flex items-center justify-center mb-4 shadow-sm">
        <AlertTriangle className="h-6 w-6 text-destructive" />
      </div>

      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-destructive/10 text-destructive border border-destructive/20 text-xs font-mono mb-3">
        VIEW ERROR
      </div>

      <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-2">
        Unable to load this section
      </h2>

      <p className="max-w-md text-sm text-muted-foreground mb-6 leading-relaxed">
        An unexpected error occurred while fetching or rendering data for this
        page.
      </p>

      {process.env.NODE_ENV !== "production" && error.message && (
        <div className="max-w-md mb-6 p-3 rounded-lg bg-muted/60 border text-xs font-mono text-muted-foreground text-left overflow-x-auto">
          {error.message}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <Button onClick={() => reset()} className="gap-2" size="sm">
          <RefreshCw className="h-4 w-4" /> Try Again
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href="/app/overview" className="gap-2">
            <LayoutDashboard className="h-4 w-4" /> Return to Overview
          </Link>
        </Button>
      </div>
    </div>
  );
}
