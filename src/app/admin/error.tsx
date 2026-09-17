"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { Button } from "@/components/ui/button";
import { ShieldAlert, RefreshCw, ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
    console.error("[Admin Error Boundary Caught Exception]:", error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
      <div className="h-14 w-14 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center mb-5 shadow-sm">
        <ShieldAlert className="h-7 w-7 text-destructive" />
      </div>

      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-destructive/10 text-destructive border border-destructive/20 text-xs font-mono mb-3">
        ADMIN CONSOLE EXCEPTION
      </div>

      <h1 className="text-2xl font-bold tracking-tight mb-2">
        Admin Operation Failed
      </h1>

      <p className="max-w-md text-sm text-muted-foreground mb-6 leading-relaxed">
        A system error interrupted this administrative operation or telemetry
        feed.
      </p>

      {process.env.NODE_ENV !== "production" && error.message && (
        <div className="max-w-lg mb-6 p-3 rounded-lg bg-muted/60 border text-xs font-mono text-muted-foreground text-left overflow-x-auto">
          {error.message}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <Button onClick={() => reset()} className="gap-2" size="sm">
          <RefreshCw className="h-4 w-4" /> Reload View
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin" className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Admin Console
          </Link>
        </Button>
      </div>
    </div>
  );
}
