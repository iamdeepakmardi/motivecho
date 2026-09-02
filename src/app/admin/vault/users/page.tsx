"use client";

import { useState, useEffect } from "react";
import {
  Crown,
  ShieldCheck,
  ShieldAlert,
  UserCheck,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
import { AdminUserVaultItem } from "@/app/api/admin/vault/users/route";
import { format } from "date-fns";
import { toast } from "sonner";

export default function AdminVaultUsersPage() {
  const [users, setUsers] = useState<AdminUserVaultItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<AdminUserVaultItem | null>(null);
  const [grantDuration, setGrantDuration] = useState("365");
  const [isGrantDialogOpen, setIsGrantDialogOpen] = useState(false);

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
        toast.success(`Granted Vault Pro access to ${selectedUser.name}!`, {
          description: `Full 1-year historical timeline unlocked for ${grantDuration} days.`,
        });
        setIsGrantDialogOpen(false);
        fetchUsers();
      }
    } catch {
      toast.error("Failed to grant access");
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

  const premiumCount = users.filter((u) => u.isVaultUnlocked).length;

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/30 text-xs font-semibold mb-1">
          <Crown className="h-3 w-3 fill-current" />
          VAULT ACCESS MANAGEMENT
        </div>
        <PageHeader
          title="Vault Pro User Access"
          description="Grant or revoke retroactive 365-day Radar Vault intelligence access for tenants and customers."
        />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border p-4 bg-card">
          <div className="text-xs text-muted-foreground">Total Workspace Users</div>
          <div className="text-2xl font-bold mt-1">{users.length}</div>
        </Card>
        <Card className="border p-4 bg-card">
          <div className="text-xs text-muted-foreground">Vault Pro Active (1-Year Unlocked)</div>
          <div className="text-2xl font-bold text-amber-500 mt-1">{premiumCount}</div>
        </Card>
        <Card className="border p-4 bg-card">
          <div className="text-xs text-muted-foreground">Standard Free Tier</div>
          <div className="text-2xl font-bold text-muted-foreground mt-1">
            {users.length - premiumCount}
          </div>
        </Card>
      </div>

      <Card className="border shadow-sm">
        <CardHeader className="border-b pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            User & Organization Access Roster
          </CardTitle>
          <CardDescription>
            Free tier users only see competitive changes from their join date. Vault Pro unlocks complete retroactive archives.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User / Organization</TableHead>
                <TableHead>Plan Tier</TableHead>
                <TableHead>Vault Status</TableHead>
                <TableHead>Access Expiration</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id} className="hover:bg-muted/40">
                  <TableCell>
                    <div className="font-semibold text-sm">{user.name}</div>
                    <div className="text-xs text-muted-foreground font-mono">
                      {user.email} • {user.orgName}
                    </div>
                  </TableCell>

                  <TableCell>
                    <Badge variant="outline" className="capitalize text-xs font-mono">
                      {user.tier}
                    </Badge>
                  </TableCell>

                  <TableCell>
                    {user.isVaultUnlocked ? (
                      <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs">
                        <Crown className="mr-1 h-3 w-3 fill-current" />
                        Vault Pro Active
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs text-muted-foreground">
                        Free Standard
                      </Badge>
                    )}
                  </TableCell>

                  <TableCell className="text-xs font-mono">
                    {user.vaultUnlockedUntil ? (
                      format(new Date(user.vaultUnlockedUntil), "MMM d, yyyy")
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>

                  <TableCell className="text-right space-x-2">
                    {user.isVaultUnlocked ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs text-destructive hover:bg-destructive/10"
                        onClick={() => handleRevokeAccess(user)}
                      >
                        Revoke Access
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        className="text-xs bg-amber-500 hover:bg-amber-600 text-white font-medium"
                        onClick={() => {
                          setSelectedUser(user);
                          setIsGrantDialogOpen(true);
                        }}
                      >
                        <Crown className="mr-1 h-3 w-3 fill-current" />
                        Grant Vault Pro
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
              Select access duration for <strong>{selectedUser?.name}</strong> ({selectedUser?.email}). This unlocks the full 365-day retroactive competitive archive.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-3">
            <label className="text-sm font-medium">Access Duration</label>
            <Select value={grantDuration} onValueChange={(v) => setGrantDuration(v ?? "365")}>
              <SelectTrigger>
                <SelectValue placeholder="Select duration" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">30 Days (1 Month Trial)</SelectItem>
                <SelectItem value="90">90 Days (Quarterly)</SelectItem>
                <SelectItem value="365">365 Days (1 Full Year Pro Access)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsGrantDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-amber-500 hover:bg-amber-600 text-white font-medium"
              onClick={handleGrantAccess}
            >
              Confirm & Grant Access
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
