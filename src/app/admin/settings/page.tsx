"use client";

import { PageHeader } from "@/components/dashboard/PageHeader";

export default function AdminSettings() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Settings"
        description="Global platform configurations."
      />
      <div className="p-12 text-center border rounded-lg bg-card text-muted-foreground">
        API Keys, Webhooks, and Global Feature Flags go here.
      </div>
    </div>
  );
}
