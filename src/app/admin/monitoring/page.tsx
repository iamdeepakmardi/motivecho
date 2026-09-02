"use client";

import { PageHeader } from "@/components/dashboard/PageHeader";

export default function AdminMonitoring() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Monitoring Health"
        description="System-wide crawler performance and latency."
      />
      <div className="p-12 text-center border rounded-lg bg-card text-muted-foreground">
        Grafana dashboards / Datadog embeds would go here.
      </div>
    </div>
  );
}
