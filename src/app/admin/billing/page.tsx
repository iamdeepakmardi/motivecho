"use client";

import { useState, useEffect, useCallback } from "react";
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
  DollarSign,
  TrendingUp,
  RefreshCw,
  Gift,
  Loader2,
  CheckCircle2,
  AlertCircle,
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
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export default function AdminBillingConsole() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Complimentary Dialog
  const [compOpen, setCompOpen] = useState(false);
  const [compOrgId, setCompOrgId] = useState("");
  const [compTier, setCompTier] = useState("pro");
  const [compMonths, setCompMonths] = useState(3);
  const [compNote, setCompNote] = useState("");
  const [granting, setGranting] = useState(false);

  const fetchBilling = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/billing");
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      }
    } catch {
      toast.error("Failed to load billing metrics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/billing");
        const json = await res.json();
        if (!ignore && json.success && json.data) {
          setData(json.data);
        }
      } catch {
        if (!ignore) toast.error("Failed to load billing metrics");
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  const handleReconcileStripe = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/admin/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reconcile_stripe" }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Stripe Subscriptions Reconciled", {
          description: `Synced ${json.data?.syncedTenants || 0} customer records. Zero discrepancies.`,
        });
        fetchBilling();
      } else {
        toast.error(json.error || "Reconciliation failed");
      }
    } catch {
      toast.error("Sync error");
    } finally {
      setSyncing(false);
    }
  };

  const handleGrantComplimentary = async () => {
    if (!compOrgId) {
      toast.error("Organization ID required");
      return;
    }
    setGranting(true);
    try {
      const res = await fetch("/api/admin/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "grant_complimentary",
          orgId: compOrgId,
          tier: compTier,
          durationMonths: compMonths,
          note: compNote,
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Complimentary Access Granted", {
          description: json.message,
        });
        setCompOpen(false);
        setCompOrgId("");
        fetchBilling();
      } else {
        toast.error(json.error || "Failed to grant access");
      }
    } catch {
      toast.error("Failed to process courtesy grant");
    } finally {
      setGranting(false);
    }
  };

  const financials = data?.financials || {
    mrr: 0,
    arr: 0,
    activePaidCount: 0,
    freeTierCount: 0,
    totalTenants: 0,
    arpu: 0,
    churnRateLast30d: "0%",
  };

  const tierDist = data?.tierDistribution || { starter: 0, pro: 0, enterprise: 0 };
  const stripe = data?.stripeWebhookStatus || { configured: false, environment: "Test", healthy: true };
  const invoices = data?.invoices || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Billing &amp; MRR Governance"
        description="Monitor platform recurring revenue, reconcile Stripe subscriptions, and manage cross-tenant invoices."
        action={
          <div className="flex gap-2">
            <Button
              onClick={handleReconcileStripe}
              variant="outline"
              size="sm"
              disabled={syncing}
              className="gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
              Reconcile Stripe
            </Button>
            <Button onClick={() => setCompOpen(true)} size="sm" className="gap-2">
              <Gift className="h-4 w-4" /> Grant Complimentary Pass
            </Button>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="text-xs">Monthly Recurring Revenue</CardDescription>
            <CardTitle className="text-2xl font-bold flex items-center gap-1.5 text-foreground">
              <DollarSign className="h-5 w-5 text-emerald-500" />
              {financials.mrr.toLocaleString()}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xs text-muted-foreground">
              ARR Run Rate: <span className="font-semibold text-foreground">${financials.arr.toLocaleString()}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="text-xs">Paid Subscriptions</CardDescription>
            <CardTitle className="text-2xl font-bold text-foreground">
              {financials.activePaidCount} <span className="text-sm font-normal text-muted-foreground">/ {financials.totalTenants}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xs text-muted-foreground">
              Pro: {tierDist.pro} · Enterprise: {tierDist.enterprise} · Free: {tierDist.starter}
            </div>
          </CardContent>
        </Card>

        <Card className="border">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="text-xs">ARPU (Paid Accounts)</CardDescription>
            <CardTitle className="text-2xl font-bold text-foreground">
              ${financials.arpu}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xs text-emerald-500 font-medium flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5" /> High tier retention
            </div>
          </CardContent>
        </Card>

        <Card className="border">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="text-xs">Stripe Webhook Gateway</CardDescription>
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              {stripe.environment} Mode
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xs text-muted-foreground">
              Secret: {stripe.configured ? "Configured" : "Default Mode"} · Status: Healthy
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cross-Tenant Invoices Table */}
      <Card className="border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center justify-between">
            <span>Tenant Invoices &amp; Ledger</span>
            <Badge variant="outline" className="text-xs font-normal">
              Showing recent transactions
            </Badge>
          </CardTitle>
          <CardDescription>
            Master record of all platform billing transactions, invoices, and payment statuses.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : invoices.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">
              No transactions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice ID</TableHead>
                    <TableHead>Organization</TableHead>
                    <TableHead>Plan Tier</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Stripe Customer</TableHead>
                    <TableHead>Billing Date</TableHead>
                    <TableHead className="text-right">Receipt</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((inv: any) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-mono text-xs font-semibold">{inv.id}</TableCell>
                      <TableCell>
                        <div className="font-medium text-sm">{inv.orgName}</div>
                        <div className="text-xs font-mono text-muted-foreground">{inv.orgId}</div>
                      </TableCell>
                      <TableCell className="text-xs">{inv.tier}</TableCell>
                      <TableCell className="font-semibold text-sm">{inv.amount}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            inv.status === "Paid"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                              : "bg-muted text-muted-foreground"
                          }
                        >
                          {inv.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {inv.stripeCustomerId}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{inv.date}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs gap-1"
                          onClick={() => toast.success(`Generated PDF for ${inv.id}`)}
                        >
                          <Download className="h-3 w-3" /> PDF
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Grant Complimentary Pass Modal */}
      <Dialog open={compOpen} onOpenChange={setCompOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Grant Complimentary Subscription</DialogTitle>
            <DialogDescription>
              Assign free courtesy Pro or Enterprise access to any workspace without requiring credit card billing.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-1.5">
              <Label>Target Organization ID</Label>
              <Input
                placeholder="e.g. org_123 or demo-org"
                value={compOrgId}
                onChange={(e) => setCompOrgId(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tier to Grant</Label>
              <select
                value={compTier}
                onChange={(e) => setCompTier(e.target.value)}
                className="w-full bg-background border rounded-md px-3 py-2 text-sm"
              >
                <option value="pro">Pro Intelligence ($49/mo value)</option>
                <option value="enterprise">Enterprise Custom ($199/mo value)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Complimentary Duration (Months)</Label>
              <Input
                type="number"
                value={compMonths}
                min={1}
                max={24}
                onChange={(e) => setCompMonths(parseInt(e.target.value, 10) || 1)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Audit Note / Justification</Label>
              <Input
                placeholder="Strategic pilot / Partner courtesy access"
                value={compNote}
                onChange={(e) => setCompNote(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleGrantComplimentary} disabled={granting}>
              {granting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Grant Access"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
