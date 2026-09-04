"use client";

import { useEffect, useState, useCallback } from "react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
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
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  History,
  ShieldCheck,
  Search,
  UserCheck,
  RefreshCw,
  Loader2,
  Lock,
  ExternalLink,
} from "lucide-react";

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [impersonating, setImpersonating] = useState(false);

  // Impersonation modal input
  const [targetEmail, setTargetEmail] = useState("");

  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/audit");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setLogs(json.data);
      }
    } catch {
      toast.error("Failed to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/audit");
        const json = await res.json();
        if (!ignore && json.success && Array.isArray(json.data)) {
          setLogs(json.data);
        }
      } catch {
        if (!ignore) toast.error("Failed to load audit logs.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  const handleStartImpersonation = async (email: string) => {
    if (!email) {
      toast.error("Please enter a user email to impersonate.");
      return;
    }
    setImpersonating(true);
    try {
      const res = await fetch("/api/admin/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: `user-${Date.now()}`,
          targetEmail: email,
          targetName: email.split("@")[0],
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Impersonation Session Created", {
          description: `Switching context to ${email}...`,
        });
        window.location.href = json.data?.impersonationUrl || "/app/overview";
      } else {
        toast.error("Impersonation failed", { description: json.error });
      }
    } catch {
      toast.error("Network error creating impersonation session.");
    } finally {
      setImpersonating(false);
    }
  };

  const filteredLogs = logs.filter(
    (l) =>
      l.actorEmail?.toLowerCase().includes(search.toLowerCase()) ||
      l.action?.toLowerCase().includes(search.toLowerCase()) ||
      l.targetType?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Trail &amp; User Impersonation"
        description="Immutable compliance logs of administrative events, workspace role updates, and customer support impersonation."
        action={
          <Button onClick={fetchLogs} variant="outline" size="sm" className="gap-2">
            <RefreshCw className="h-4 w-4" /> Refresh Audit Trail
          </Button>
        }
      />

      {/* Support Impersonation Card */}
      <Card className="border-primary/30 bg-primary/5">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-primary" />
            Customer Support User Impersonation
          </CardTitle>
          <CardDescription className="text-xs">
            Generate a secure, 1-hour session token to inspect a specific customer&apos;s workspace exactly as they see it. All impersonation actions are recorded in the audit trail.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 max-w-md">
            <Input
              placeholder="customer@example.com"
              value={targetEmail}
              onChange={(e) => setTargetEmail(e.target.value)}
              className="text-xs h-9"
            />
            <Button
              size="sm"
              disabled={impersonating || !targetEmail}
              onClick={() => handleStartImpersonation(targetEmail)}
              className="gap-2 shrink-0 h-9 text-xs"
            >
              {impersonating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              Impersonate
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Audit Logs Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Administrative Audit Trail ({filteredLogs.length})
            </CardTitle>
            <CardDescription>
              Chronological log of role elevations, workspace modifications, and billing actions.
            </CardDescription>
          </div>
          <div className="w-64">
            <Input
              placeholder="Filter by actor or action..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 text-xs"
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-10 text-sm text-muted-foreground">
              No audit logs matching search filter.
            </div>
          ) : (
            <div className="border rounded-md overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Actor Email</TableHead>
                    <TableHead>Target Entity</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead className="text-right">Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {log.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium text-xs">
                        {log.actorEmail}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {log.targetType}: {log.targetId || "-"}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground">
                        {log.ipAddress || "127.0.0.1"}
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
