import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ShieldAlert, ArrowLeft, Home, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background text-foreground text-center">
      <div className="h-16 w-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-6 shadow-sm">
        <ShieldAlert className="h-8 w-8 text-primary" />
      </div>

      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-muted border text-xs font-mono text-muted-foreground mb-4">
        404 • PAGE NOT FOUND
      </div>

      <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">
        Radar Target Lost
      </h1>

      <p className="max-w-md text-sm sm:text-base text-muted-foreground mb-8 leading-relaxed">
        The intelligence route or competitor signal you are trying to reach does
        not exist or has been relocated.
      </p>

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <Button asChild variant="default" className="gap-2">
          <Link href="/app/overview">
            <Home className="h-4 w-4" /> Go to Dashboard
          </Link>
        </Button>
        <Button asChild variant="outline" className="gap-2">
          <Link href="/app/competitors">
            <Search className="h-4 w-4" /> Tracked Competitors
          </Link>
        </Button>
      </div>

      <div className="mt-16 text-xs text-muted-foreground font-mono">
        Competitor Radar Autonomous Intelligence Engine
      </div>
    </div>
  );
}
