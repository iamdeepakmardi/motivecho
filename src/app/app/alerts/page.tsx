"use client";

import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAppStore } from "@/lib/mock-data/store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Check, X, Bell, ExternalLink } from "lucide-react";
import Link from "next/link";

export default function AlertsList() {
  const { alerts, competitors, markAlertRead, dismissAlert } = useAppStore();
  
  const activeAlerts = alerts
    .filter(a => !a.dismissed)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  if (activeAlerts.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Alerts" description="Actionable notifications requiring your attention." />
        <div className="text-center py-24 border rounded-lg bg-card">
          <Bell className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
          <h2 className="text-xl font-semibold mb-2">You&apos;re all caught up!</h2>
          <p className="text-muted-foreground">No active alerts at the moment.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Alerts" description="Actionable notifications requiring your attention." />

      <div className="space-y-4">
        {activeAlerts.map(alert => {
          const comp = competitors.find(c => c.id === alert.competitorId);
          return (
            <Card key={alert.id} className={`transition-colors ${alert.read ? 'opacity-70' : 'border-l-4 border-l-primary'}`}>
              <CardContent className="p-4 sm:p-6 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    {!alert.read && <span className="flex h-2 w-2 rounded-full bg-primary"></span>}
                    <Badge variant={alert.impact === "high" ? "destructive" : "secondary"} className="capitalize">
                      {alert.impact} Impact
                    </Badge>
                    <span className="text-xs text-muted-foreground">{comp?.name} • {format(new Date(alert.createdAt), "MMM d, h:mm a")}</span>
                  </div>
                  <h3 className="font-semibold text-lg">{alert.title}</h3>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/app/changes/${alert.changeId}`}>
                      View Details
                    </Link>
                  </Button>
                  {!alert.read && (
                    <Button variant="ghost" size="icon" onClick={() => markAlertRead(alert.id)} title="Mark as read">
                      <Check className="h-4 w-4" />
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" onClick={() => dismissAlert(alert.id)} title="Dismiss">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
