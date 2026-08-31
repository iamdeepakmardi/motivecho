"use client";

import { PageHeader } from "@/components/dashboard/PageHeader";

export default function AdminBilling() {
  return (
    <div className="space-y-6">
      <PageHeader title="Billing & Subscriptions" description="Manage Stripe integration and customer plans." />
      <div className="p-12 text-center border rounded-lg bg-card text-muted-foreground">
        Stripe dashboard integration goes here.
      </div>
    </div>
  );
}
