"use client";

import { useState, useEffect, useMemo } from "react";
import { Crown, ShieldCheck, Users, Search, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { AdminUserVaultItem } from "@/app/api/admin/vault/users/route";
import { format, isPast } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const DURATION_PRESETS = [
  { label: "7 Days (Trial)", value: "7" },
  { label: "30 Days (1 Month)", value: "30" },
  { label: "90 Days (Quarterly)", value: "90" },
  { label: "365 Days (1 Year)", value: "365" },
  { label: "Lifetime VIP", value: "9999" },
];

type VaultStatus = "active" | "expired" | "free";

function getVaultStatus(user: AdminUserVaultItem): VaultStatus {
  if (!user.isVaultUnlocked) return "free";
  if (user.vaultUnlockedUntil && isPast(new Date(user.vaultUnlockedUntil)))
    return "expired";
  return "active";
}

function VaultStatusBadge({ status }: { status: VaultStatus }) {
  if (status === "active") {
    return (
      <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs gap-1">
        <Crown className="h-3 w-3 fill-current" />
        Vault Pro Active
      </Badge>
    );
  }
  if (status === "expired") {
    return (
      <Badge
        variant="outline"
        className="text-xs text-red-600 border-red-200 bg-red-50/50 gap-1"
      >
        Expired
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="text-xs text-muted-foreground">
      Free Standard
    </Badge>
  );
}

export default function AdminVaultUsersPage() {
  const [users, setUsers] = useState<AdminUserVaultItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<AdminUserVaultItem | null>(
    null,
  );
  const [grantDuration, setGrantDuration] = useState("365");
  const [isGrantDialogOpen, setIsGrantDialogOpen] = useState(false);
  const [isGranting, setIsGranting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  async function fetchUsers() {
    try {
      const res = await fetch("/api/admin/vault/users");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setUsers(json.data);
      }
    } catch (err) {
      console.warn("Failed to fetch users:", err);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let ignore = false;
    async function loadUsers() {
      try {
        const res = await fetch("/api/admin/vault/users");
        const json = await res.json();
        if (!ignore && json.success && Array.isArray(json.data)) {
          setUsers(json.data);
        }
      } catch (err) {
        console.warn("Failed to fetch users:", err);
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    }
    loadUsers();
    return () => {
      ignore = true;
    };
  }, []);

  const handleGrantAccess = async () => {
    if (!selectedUser) return;
    setIsGranting(true);
    try {
      const res = await fetch("/api/admin/vault/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: selectedUser.id,
          orgId: selectedUser.orgId,
          action: "grant",
          durationDays: parseInt(grantDuration, 10),
        }),
      });
      const data = await res.json();
      if (data.success) {
        const presetLabel =
          DURATION_PRESETS.find((p) => p.value === grantDuration)?.label ||
          `${grantDuration} days`;
        toast.success(`Granted Vault Pro access to ${selectedUser.name}!`, {
          description: `${presetLabel} unlocked.`,
        });
        setIsGrantDialogOpen(false);
        fetchUsers();
      } else {
        toast.error("Failed to grant access", { description: data.error });
      }
    } catch {
      toast.error("Failed to grant access");
    } finally {
      setIsGranting(false);
    }
  };

  const handleRevokeAccess = async (user: AdminUserVaultItem) => {
    if (!confirm(`Revoke Radar Vault Pro access for ${user.name}?`)) return;
    try {
      const res = await fetch("/api/admin/vault/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          orgId: user.orgId,
          action: "revoke",
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.info(`Revoked Vault Pro access for ${user.name}`);
        fetchUsers();
      }
    } catch {
      toast.error("Failed to revoke access");
    }
  };

  const filteredUsers = useMemo(() => {
    if (!searchQuery.trim()) return users;
    const q = searchQuery.toLowerCase();
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.orgName?.toLowerCase().includes(q),
    );
  }, [users, searchQuery]);

  const premiumCount = users.filter(
    (u) => getVaultStatus(u) === "active",
  ).length;
  const expiredCount = users.filter(
    (u) => getVaultStatus(u) === "expired",
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-[11px] font-mono font-semibold text-neutral-700 mb-2 shadow-2xs">
          <ShieldCheck className="h-3 w-3" />
          VAULT ACCESS MANAGEMENT
        </div>
        <PageHeader
          title="User Access"
          description="Grant or revoke retroactive Radar Vault Pro access for users and organizations."
        />
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <div className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider mb-1">
            Total Users
          </div>
          <div className="text-2xl font-bold tracking-tight text-neutral-900">
            {users.length}
          </div>
        </div>
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <div className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider mb-1">
            Vault Pro Active
          </div>
          <div className="text-2xl font-bold tracking-tight text-amber-600">
            {premiumCount}
          </div>
        </div>
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <div className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider mb-1">
            Expired
          </div>
          <div className="text-2xl font-bold tracking-tight text-red-500">
            {expiredCount}
          </div>
        </div>
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <div className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider mb-1">
            Scout (Free)
          </div>
          <div className="text-2xl font-bold tracking-tight text-neutral-500">
            {users.length - premiumCount - expiredCount}
          </div>
        </div>
      </div>

      {/* Users Table Card */}
      <Card className="rounded-2xl border border-neutral-200/80 bg-white shadow-xs overflow-hidden">
        <CardHeader className="border-b pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-4 w-4 text-neutral-600" />
                User & Organization Access Roster
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Scout (Free) tier users are limited to 2 competitor domains,
                daily crawls, and 30-day history. Pro tier unlocks 25
                competitors, hourly crawls, and full retroactive archive.
              </CardDescription>
            </div>
            {/* Search */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search name, email, org..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-xs bg-card"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16 gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              <span className="text-xs font-mono text-muted-foreground">
                Loading user roster...
              </span>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-neutral-50/70 text-[11px]">
                  <TableHead className="font-mono uppercase tracking-wider text-neutral-500">
                    User / Organization
                  </TableHead>
                  <TableHead className="font-mono uppercase tracking-wider text-neutral-500">
                    Plan Tier
                  </TableHead>
                  <TableHead className="font-mono uppercase tracking-wider text-neutral-500">
                    Vault Status
                  </TableHead>
                  <TableHead className="font-mono uppercase tracking-wider text-neutral-500">
                    Access Until
                  </TableHead>
                  <TableHead className="text-right font-mono uppercase tracking-wider text-neutral-500">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center py-12 text-muted-foreground text-xs"
                    >
                      {searchQuery
                        ? `No users matching "${searchQuery}"`
                        : "No users found."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((user) => {
                    const vaultStatus = getVaultStatus(user);
                    return (
                      <TableRow
                        key={user.id}
                        className="hover:bg-neutral-50/60"
                      >
                        <TableCell>
                          <div className="font-semibold text-sm text-neutral-900">
                            {user.name}
                          </div>
                          <div className="text-xs text-muted-foreground font-mono">
                            {user.email} {user.orgName && `• ${user.orgName}`}
                          </div>
                        </TableCell>

                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-xs font-mono",
                              user.tier?.toLowerCase() === "pro"
                                ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
                                : "border-neutral-200 bg-neutral-100 text-neutral-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
                            )}
                          >
                            {user.tier?.toLowerCase() === "pro"
                              ? "Pro ($49/mo)"
                              : "Scout (Free)"}
                          </Badge>
                        </TableCell>

                        <TableCell>
                          <VaultStatusBadge status={vaultStatus} />
                        </TableCell>

                        <TableCell className="text-xs font-mono text-neutral-600">
                          {user.vaultUnlockedUntil ? (
                            <span
                              className={cn(
                                vaultStatus === "expired" && "text-red-500",
                              )}
                            >
                              {format(
                                new Date(user.vaultUnlockedUntil),
                                "MMM d, yyyy",
                              )}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>

                        <TableCell className="text-right space-x-2">
                          {vaultStatus === "active" ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-xs text-destructive hover:bg-destructive/10 border-destructive/30"
                              onClick={() => handleRevokeAccess(user)}
                            >
                              Revoke Access
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              className="text-xs bg-amber-500 hover:bg-amber-600 text-white font-medium gap-1"
                              onClick={() => {
                                setSelectedUser(user);
                                setGrantDuration("365");
                                setIsGrantDialogOpen(true);
                              }}
                            >
                              <Crown className="h-3 w-3 fill-current" />
                              {vaultStatus === "expired"
                                ? "Renew Pro"
                                : "Grant Vault Pro"}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Grant Duration Dialog */}
      <Dialog open={isGrantDialogOpen} onOpenChange={setIsGrantDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-500" />
              Grant Vault Pro Access
            </DialogTitle>
            <DialogDescription>
              Select access duration for <strong>{selectedUser?.name}</strong> (
              {selectedUser?.email}). This unlocks the full retroactive
              competitive archive.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-3">
            <label className="text-sm font-medium">Access Duration</label>
            <div className="grid grid-cols-1 gap-2">
              {DURATION_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setGrantDuration(preset.value)}
                  className={cn(
                    "flex items-center justify-between rounded-lg border px-4 py-2.5 text-sm font-medium transition-all",
                    grantDuration === preset.value
                      ? "border-amber-500 bg-amber-50 text-amber-800"
                      : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50",
                  )}
                >
                  <span>{preset.label}</span>
                  {preset.value === "9999" && (
                    <span className="text-[10px] font-mono font-bold text-amber-600 uppercase">
                      VIP
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsGrantDialogOpen(false)}
              disabled={isGranting}
            >
              Cancel
            </Button>
            <Button
              className="bg-amber-500 hover:bg-amber-600 text-white font-medium gap-1"
              onClick={handleGrantAccess}
              disabled={isGranting}
            >
              {isGranting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Granting...
                </>
              ) : (
                <>
                  <Crown className="h-3.5 w-3.5 fill-current" /> Confirm & Grant
                  Access
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
