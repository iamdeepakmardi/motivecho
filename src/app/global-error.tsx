"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function RootGlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
    console.error("[Root Layout Crash]:", error);
  }, [error]);


  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center font-sans antialiased">
        <div className="h-16 w-16 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center mb-6">
          <AlertTriangle className="h-8 w-8 text-destructive" />
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-3">
          Application Error
        </h1>

        <p className="max-w-md text-sm text-muted-foreground mb-8">
          A critical system error occurred. Please refresh the page or try
          again.
        </p>

        <Button onClick={() => reset()} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Reload Application
        </Button>
      </body>
    </html>
  );
}
