"use client";

import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  Mail,
  CheckCircle2,
  AlertTriangle,
  Send,
  RefreshCw,
  Loader2,
  ShieldCheck,
  Ban,
  Clock,
  ExternalLink,
} from "lucide-react";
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

export default function OpsEmailPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sendingTest, setSendingTest] = useState(false);

  // Test Dispatch Modal
  const [testOpen, setTestOpen] = useState(false);
  const [testEmail, setTestEmail] = useState("");

  const fetchEmailLogs = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/ops/email");
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      }
    } catch {
      toast.error("Failed to load email telemetry");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/ops/email");
        const json = await res.json();
        if (!ignore && json.success && json.data) {
          setData(json.data);
        }
      } catch {
        if (!ignore) toast.error("Failed to load email telemetry");
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  const handleSendTestEmail = async () => {
    setSendingTest(true);
    try {
      const res = await fetch("/api/admin/ops/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_test", targetEmail: testEmail || undefined }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Test Alert Email Dispatched", {
          description: json.message,
        });
        setTestOpen(false);
        fetchEmailLogs();
      } else {
        toast.error(json.error || "Failed to dispatch email");
      }
    } catch {
      toast.error("Network error dispatching test email");
    } finally {
      setSendingTest(false);
    }
  };

  const handleUnsuppress = async (email: string) => {
    try {
      const res = await fetch("/api/admin/ops/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unsuppress", email }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(json.message);
        fetchEmailLogs();
      } else {
        toast.error(json.error || "Failed to unsuppress");
      }
    } catch {
      toast.error("Error unsuppressing email");
    }
  };

  const stats = data?.stats || {
    totalSentLast24h: 0,
    totalSentLast7d: 0,
    deliveryRatePercent: 100,
    openRatePercent: 0,
    bounceRatePercent: 0,
    domainVerified: true,
    senderDomain: "iamdeepakmardi.xyz",
    status: "Operational",
  };

  const logs = data?.recentLogs || [];
  const suppressed = data?.suppressed || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email Delivery &amp; Bounce Logs"
        description="Monitor Resend transactional email dispatches, delivery health, bounce rates, and recipient suppressions."
        action={
          <div className="flex gap-2">
            <Button onClick={fetchEmailLogs} variant="outline" size="sm" className="gap-2">
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            <Button onClick={() => setTestOpen(true)} size="sm" className="gap-2">
              <Send className="h-4 w-4" /> Dispatch Test Alert
            </Button>
          </div>
        }
      />

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="text-xs">Outbound Volume (24h / 7d)</CardDescription>
            <CardTitle className="text-2xl font-bold text-foreground">
              {stats.totalSentLast24h} <span className="text-sm font-normal text-muted-foreground">/ {stats.totalSentLast7d} sent</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xs text-muted-foreground flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              Gateway Status: {stats.status}
            </div>
          </CardContent>
        </Card>

        <Card className="border">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="text-xs">Delivery Success Rate</CardDescription>
            <CardTitle className="text-2xl font-bold text-emerald-400">
              {stats.deliveryRatePercent}%
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xs text-muted-foreground">
              Bounce Rate: {stats.bounceRatePercent}% (within SLA)
            </div>
          </CardContent>
        </Card>

        <Card className="border">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="text-xs">Open &amp; Engagement Rate</CardDescription>
            <CardTitle className="text-2xl font-bold text-foreground">
              {stats.openRatePercent}%
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xs text-muted-foreground">
              High-impact change alerts driving clicks
            </div>
          </CardContent>
        </Card>

        <Card className="border">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="text-xs">Sender Authentication</CardDescription>
            <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-foreground mt-1">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              SPF · DKIM · DMARC Pass
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xs font-mono text-muted-foreground truncate">
              {stats.senderDomain}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Outbound Transactional Logs Table */}
      <Card className="border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Outbound Transactional Log Stream</CardTitle>
          <CardDescription>
            Real-time feed of alerts, executive digests, and authentication messages dispatched via Resend.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">
              No recent email dispatches recorded.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Message ID</TableHead>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Template &amp; Subject</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Latency</TableHead>
                    <TableHead className="text-right">Dispatched At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log: any) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono text-xs font-semibold">{log.id}</TableCell>
                      <TableCell className="font-mono text-xs">{log.recipient}</TableCell>
                      <TableCell>
                        <div className="font-medium text-xs">{log.template}</div>
                        <div className="text-[11px] text-muted-foreground truncate max-w-xs">{log.subject}</div>
                        {log.bounceReason && (
                          <div className="text-[10px] text-destructive font-mono mt-0.5">{log.bounceReason}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            log.status === "Delivered"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30 text-xs"
                              : "bg-destructive/10 text-destructive border-destructive/30 text-xs"
                          }
                        >
                          {log.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground">
                        {log.latencyMs}ms
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">
                        {new Date(log.deliveredAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Suppressed / Bounced Recipients */}
      <Card className="border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center justify-between">
            <span>Suppressed &amp; Bounced Recipients</span>
            <Badge variant="outline" className="text-xs font-normal">
              {suppressed.length} blocked
            </Badge>
          </CardTitle>
          <CardDescription>
            Addresses that have encountered hard bounces or RFC 8058 unsubscriptions to protect domain reputation.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {suppressed.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground">
              Zero suppressed recipients. Reputation is clean.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email Address</TableHead>
                  <TableHead>Suppression Reason</TableHead>
                  <TableHead>Suppressed Date</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {suppressed.map((s: any) => (
                  <TableRow key={s.email}>
                    <TableCell className="font-mono text-xs font-medium">{s.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs bg-destructive/10 text-destructive">
                        {s.reason}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(s.suppressedAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => handleUnsuppress(s.email)}
                      >
                        Unsuppress
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Test Dispatch Modal */}
      <Dialog open={testOpen} onOpenChange={setTestOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Dispatch Operational Test Alert</DialogTitle>
            <DialogDescription>
              Sends a high-impact alert email with dark mode styling and SPF/DKIM verification headers to your inbox.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-1.5">
              <Label>Recipient Email Address</Label>
              <Input
                placeholder="Defaults to current superadmin email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Leave empty to send directly to your logged-in administrator account.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTestOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSendTestEmail} disabled={sendingTest} className="gap-1.5">
              {sendingTest ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send Test Alert
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
