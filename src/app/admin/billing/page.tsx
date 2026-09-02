"use client";

import { useState } from "react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CreditCard,
  Check,
  Sparkles,
  Download,
  ArrowUpRight,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const plans = [
  {
    id: "starter",
    name: "Starter",
    price: "$0",
    interval: "forever",
    description: "Essential competitive tracking for individuals.",
    features: [
      "Up to 3 Competitors",
      "Daily automated crawls",
      "Standard text diffing",
      "Email digests",
    ],
    current: false,
  },
  {
    id: "pro",
    name: "Pro Intelligence",
    price: "$49",
    interval: "per month",
    description: "High-frequency crawls and AI strategic analysis.",
    features: [
      "Up to 15 Competitors",
      "Hourly crawl intervals",
      "Full-page WebP screenshots",
      "Gemini 2.0 Strategic AI Insights",
      "Executive PDF reports",
      "High-impact change alerts",
    ],
    current: true,
  },
  {
    id: "enterprise",
    name: "Enterprise Custom",
    price: "$199",
    interval: "per month",
    description: "Dedicated crawler queues, custom proxies, and SLA.",
    features: [
      "Unlimited Competitors",
      "On-demand 15-min scans",
      "Multi-tenant workspace roles",
      "Dedicated crawler IP pools",
      "Custom webhook integrations",
      "Priority strategy support",
    ],
    current: false,
  },
];

const mockInvoices = [
  {
    id: "INV-2026-08",
    date: "Aug 1, 2026",
    amount: "$49.00",
    status: "Paid",
    plan: "Pro Intelligence",
  },
  {
    id: "INV-2026-07",
    date: "Jul 1, 2026",
    amount: "$49.00",
    status: "Paid",
    plan: "Pro Intelligence",
  },
  {
    id: "INV-2026-06",
    date: "Jun 1, 2026",
    amount: "$49.00",
    status: "Paid",
    plan: "Pro Intelligence",
  },
];

export default function AdminBilling() {
  const [selectedPlan, setSelectedPlan] = useState("pro");
  const [openPlanModal, setOpenPlanModal] = useState(false);

  const handleDownloadInvoice = (invId: string) => {
    toast.success(`Downloading invoice ${invId}`, {
      description: "Generating PDF receipt for your records.",
    });
  };

  const handleUpdatePlan = (planName: string) => {
    setSelectedPlan(planName.toLowerCase());
    setOpenPlanModal(false);
    toast.success("Subscription Updated", {
      description: `Your workspace has been updated to the ${planName} tier.`,
    });
  };

  return (
    <div className="space-y-8 max-w-6xl">
      <PageHeader
        title="Billing & Subscriptions"
        description="Manage your enterprise subscription, resource quotas, and invoice history."
        action={
          <Dialog open={openPlanModal} onOpenChange={setOpenPlanModal}>
            <DialogTrigger render={<Button />}>
              <Sparkles className="mr-1.5 h-4 w-4" /> Change Subscription Plan
            </DialogTrigger>
            <DialogContent className="max-w-4xl">
              <DialogHeader>
                <DialogTitle>Select Your Plan</DialogTitle>
                <DialogDescription>
                  Choose the right monitoring tier for your competitive
                  intelligence needs.
                </DialogDescription>
              </DialogHeader>
              <div className="grid md:grid-cols-3 gap-4 pt-4">
                {plans.map((plan) => (
                  <Card
                    key={plan.id}
                    className={`flex flex-col ${plan.current ? "border-primary ring-1 ring-primary" : ""}`}
                  >
                    <CardHeader>
                      <div className="flex justify-between items-center mb-1">
                        <CardTitle className="text-lg">{plan.name}</CardTitle>
                        {plan.current && (
                          <Badge variant="default">Current</Badge>
                        )}
                      </div>
                      <div className="text-2xl font-bold">
                        {plan.price}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          {plan.interval}
                        </span>
                      </div>
                      <CardDescription className="text-xs mt-1">
                        {plan.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex-1 space-y-2">
                      {plan.features.map((f, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-2 text-xs"
                        >
                          <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                          <span>{f}</span>
                        </div>
                      ))}
                    </CardContent>
                    <CardFooter>
                      <Button
                        className="w-full text-xs"
                        variant={plan.current ? "outline" : "default"}
                        onClick={() => handleUpdatePlan(plan.name)}
                        disabled={plan.current}
                      >
                        {plan.current
                          ? "Active Plan"
                          : "Switch to " + plan.name}
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            </DialogContent>
          </Dialog>
        }
      />

      {/* Current Active Subscription Banner */}
      <div className="grid md:grid-cols-3 gap-6">
        <Card className="md:col-span-2 border-primary/20 bg-linear-to-br from-card to-primary/5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <Badge
                  variant="outline"
                  className="mb-2 bg-background/80 text-primary border-primary/30"
                >
                  Active Tier
                </Badge>
                <CardTitle className="text-2xl">
                  Pro Intelligence Plan
                </CardTitle>
              </div>
              <div className="text-right">
                <span className="text-3xl font-bold text-foreground">$49</span>
                <span className="text-sm text-muted-foreground"> / month</span>
              </div>
            </div>
            <CardDescription>
              Renews automatically on <strong>October 1, 2026</strong> using
              card ending in 4242.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-medium">
                <span>Competitor Quota</span>
                <span>
                  <strong>5</strong> / 15 Tracked
                </span>
              </div>
              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full"
                  style={{ width: "33%" }}
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-medium">
                <span>Monthly AI Snapshot Crawls</span>
                <span>
                  <strong>412</strong> / 1,500 Executed
                </span>
              </div>
              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: "27%" }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Payment Method Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-primary" /> Payment Method
            </CardTitle>
            <CardDescription>Default card for monthly billing.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between p-3 border rounded-lg bg-muted/30">
              <div className="flex items-center gap-3">
                <div className="h-8 w-12 rounded bg-neutral-900 text-white flex items-center justify-center font-bold text-xs">
                  VISA
                </div>
                <div>
                  <div className="font-mono text-sm font-semibold">
                    •••• 4242
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Expires 12/28
                  </div>
                </div>
              </div>
              <Badge variant="secondary" className="text-[10px]">
                Default
              </Badge>
            </div>
          </CardContent>
          <CardFooter>
            <Button
              variant="outline"
              size="sm"
              className="w-full text-xs"
              onClick={() => toast.info("Stripe Customer Portal redirect")}
            >
              Update Payment Method
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Invoice History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Billing & Invoice History</CardTitle>
          <CardDescription>
            Download past receipts and invoices for accounting.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice ID</TableHead>
                <TableHead>Billing Date</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Receipt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mockInvoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {inv.id}
                  </TableCell>
                  <TableCell className="text-sm">{inv.date}</TableCell>
                  <TableCell className="text-sm">{inv.plan}</TableCell>
                  <TableCell className="font-medium text-sm">
                    {inv.amount}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className="text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500/30 text-xs"
                    >
                      {inv.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => handleDownloadInvoice(inv.id)}
                    >
                      <Download className="mr-1 h-3.5 w-3.5" /> PDF
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
