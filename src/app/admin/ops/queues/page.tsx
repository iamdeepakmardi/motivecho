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
import { toast } from "sonner";
import {
  Inbox,
  RefreshCw,
  RotateCcw,
  Trash2,
  AlertOctagon,
  CheckCircle2,
  Loader2,
  Layers,
  ArrowRight,
} from "lucide-react";

export default function OpsQueuesPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<string | null>(null);

  const fetchQueues = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/ops/queues");
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      }
    } catch {
      toast.error("Failed to load queue telemetry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/ops/queues");
        const json = await res.json();
        if (!ignore && json.success && json.data) {
          setData(json.data);
        }
      } catch {
        if (!ignore) toast.error("Failed to load queue telemetry.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  const handleRetryMessage = async (msgId: string) => {
    setActing(msgId);
    try {
      const res = await fetch("/api/admin/ops/queues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "retry", messageId: msgId }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Job Dispatched", { description: json.message });
        fetchQueues();
      } else {
        toast.error("Retry failed", { description: json.error });
      }
    } catch {
      toast.error("Network error executing retry.");
    } finally {
      setActing(null);
    }
  };

  const handlePurgeQueue = async (queueName: string) => {
    if (!confirm(`Are you sure you want to purge all dead messages from ${queueName}?`)) {
      return;
    }
    setActing(queueName);
    try {
      const res = await fetch("/api/admin/ops/queues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "purge", queueName }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("DLQ Purged", { description: json.message });
        fetchQueues();
      } else {
        toast.error("Purge failed", { description: json.error });
      }
    } catch {
      toast.error("Network error purging queue.");
    } finally {
      setActing(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cloudflare Queues &amp; Dead-Letter Queue (DLQ)"
        description="Monitor distributed queue backlogs, inspect failed messages, and trigger manual retries."
        action={
          <Button onClick={fetchQueues} variant="outline" size="sm" className="gap-2">
            <RefreshCw className="h-4 w-4" /> Refresh Queues
          </Button>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* Active Queues Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {data?.queues?.map((q: any) => {
              const isDlq = q.name.includes("dlq");
              return (
                <Card key={q.id} className={isDlq ? "border-destructive/40 bg-destructive/5" : ""}>
                  <CardHeader className="py-3 pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center justify-between">
                      <span className="truncate">{q.name}</span>
                      <Badge
                        variant={isDlq ? "destructive" : "outline"}
                        className={!isDlq ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30 text-[10px]" : "text-[10px]"}
                      >
                        {q.status}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0 space-y-1">
                    <div className="text-2xl font-bold font-mono">
                      {q.messagesCount}
                      <span className="text-xs font-normal text-muted-foreground ml-1">in backlog</span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {q.description}
                    </p>
                    <div className="pt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Consumers: {q.consumersCount}</span>
                      {isDlq && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handlePurgeQueue(q.name)}
                          disabled={acting === q.name}
                          className="h-6 px-2 text-destructive hover:text-destructive hover:bg-destructive/10 text-[11px]"
                        >
                          <Trash2 className="h-3 w-3 mr-1" /> Purge
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Dead-Letter Queue (DLQ) Inspector Table */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertOctagon className="h-5 w-5 text-destructive" />
                  Dead-Letter Queue (crawl-jobs-dlq) Messages
                </CardTitle>
                <CardDescription>
                  Tasks that exceeded max retries (3) due to target site timeouts or WAF challenge blocks.
                </CardDescription>
              </div>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => handlePurgeQueue("crawl-jobs-dlq")}
                disabled={acting === "crawl-jobs-dlq"}
                className="gap-2"
              >
                <Trash2 className="h-4 w-4" /> Purge All DLQ
              </Button>
            </CardHeader>
            <CardContent>
              {(!data?.dlqMessages || data.dlqMessages.length === 0) ? (
                <div className="text-center py-10 text-sm text-muted-foreground flex flex-col items-center">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500 mb-2" />
                  <span>DLQ is clean! No unhandled message failures.</span>
                </div>
              ) : (
                <div className="border rounded-md overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Target Competitor</TableHead>
                        <TableHead>Target URL</TableHead>
                        <TableHead>Failure Reason</TableHead>
                        <TableHead>Attempts</TableHead>
                        <TableHead>Enqueued</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.dlqMessages.map((msg: any) => (
                        <TableRow key={msg.id}>
                          <TableCell className="font-semibold text-xs">
                            {msg.competitorName}
                          </TableCell>
                          <TableCell className="font-mono text-xs max-w-[220px] truncate">
                            {msg.targetUrl}
                          </TableCell>
                          <TableCell className="text-xs text-destructive font-mono">
                            {msg.errorReason}
                          </TableCell>
                          <TableCell className="text-xs font-mono">
                            {msg.failedAttempts} / 3
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(msg.enqueuedAt).toLocaleTimeString()}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRetryMessage(msg.id)}
                              disabled={acting === msg.id}
                              className="h-7 text-xs gap-1.5"
                            >
                              <RotateCcw className={`h-3 w-3 ${acting === msg.id ? "animate-spin" : ""}`} />
                              Re-queue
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
        </>
      )}
    </div>
  );
}
