"use client";

import { useEffect, useState, useCallback } from "react";
import { PageHeader } from "@/components/dashboard/PageHeader";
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
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Loader2,
  Search,
  Users,
  Building2,
  ShieldAlert,
  UserCheck,
  ShieldCheck,
  Sliders,
  ExternalLink,
  Crown,
  RefreshCw,
  Plus,
} from "lucide-react";

interface Tenant {
  id: string;
  name: string;
  tier: string;
  status: "active" | "suspended";
  industry: string;
  maxCompetitorsLimit: number;
  vaultUnlockedUntil?: string | null;
  onboardingCompleted: boolean;
  createdAt: string;
  ownerEmail: string;
  metrics: {
    competitorsCount: number;
    membersCount: number;
    monitoredPagesCount: number;
    estimatedMonthlySpend: number;
  };
}

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "user" | "viewer";
  status: "active" | "suspended";
  orgId?: string;
  lastLoginAt?: string;
  createdAt?: string;
}

export default function AdminUsersAndTenants() {
  const [activeTab, setActiveTab] = useState<"tenants" | "users">("tenants");
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Tenant Edit Dialog
  const [editTenant, setEditTenant] = useState<Tenant | null>(null);
  const [editTier, setEditTier] = useState("pro");
  const [editMaxComps, setEditMaxComps] = useState<number>(15);
  const [savingTenant, setSavingTenant] = useState(false);

  // Invite Dialog
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<"user" | "admin">("user");
  const [inviting, setInviting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [tenantsRes, usersRes] = await Promise.all([
        fetch("/api/admin/tenants").then((r) => r.json()),
        fetch("/api/admin/users").then((r) => r.json()),
      ]);

      if (tenantsRes.success && Array.isArray(tenantsRes.data)) {
        setTenants(tenantsRes.data);
      }
      if (usersRes.success && Array.isArray(usersRes.data)) {
        setUsers(usersRes.data);
      }
    } catch {
      toast.error("Failed to load workspace and user data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const [tenantsRes, usersRes] = await Promise.all([
          fetch("/api/admin/tenants").then((r) => r.json()),
          fetch("/api/admin/users").then((r) => r.json()),
        ]);

        if (!ignore) {
          if (tenantsRes.success && Array.isArray(tenantsRes.data)) {
            setTenants(tenantsRes.data);
          }
          if (usersRes.success && Array.isArray(usersRes.data)) {
            setUsers(usersRes.data);
          }
        }
      } catch {
        if (!ignore) toast.error("Failed to load workspace and user data.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  // Toggle tenant status
  const handleToggleTenantStatus = async (tenant: Tenant) => {
    const nextStatus = tenant.status === "active" ? "suspended" : "active";
    setUpdatingId(tenant.id);
    try {
      const res = await fetch("/api/admin/tenants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId: tenant.id, status: nextStatus }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(
          nextStatus === "suspended"
            ? `Tenant ${tenant.name} suspended & all member tokens revoked.`
            : `Tenant ${tenant.name} restored to active status.`,
        );
        fetchData();
      } else {
        toast.error(data.error || "Failed to update tenant status.");
      }
    } catch {
      toast.error("Network error modifying tenant.");
    } finally {
      setUpdatingId(null);
    }
  };

  // Save Tenant Quota / Tier
  const handleSaveTenantQuota = async () => {
    if (!editTenant) return;
    setSavingTenant(true);
    try {
      const res = await fetch("/api/admin/tenants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId: editTenant.id,
          tier: editTier,
          maxCompetitorsLimit: editMaxComps,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Organization ${editTenant.name} updated.`);
        setEditTenant(null);
        fetchData();
      } else {
        toast.error(data.error || "Update failed");
      }
    } catch {
      toast.error("Failed to save changes");
    } finally {
      setSavingTenant(false);
    }
  };

  // 1-Click Impersonate Tenant Owner
  const handleImpersonateTenant = async (tenant: Tenant) => {
    try {
      const res = await fetch("/api/admin/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: `user-imp-${tenant.id}`,
          targetOrgId: tenant.id,
          targetEmail: tenant.ownerEmail,
          targetName: `${tenant.name} Admin`,
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Impersonation Session Active", {
          description: `Switching to ${tenant.name} workspace...`,
        });
        window.location.href = json.data?.impersonationUrl || "/app/overview";
      } else {
        toast.error(json.error || "Failed to start impersonation");
      }
    } catch {
      toast.error("Impersonation error");
    }
  };

  // Filtered lists
  const filteredTenants = tenants.filter(
    (t) =>
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.ownerEmail.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace & Tenant Governance"
        description="Oversee multi-tenant organizations, seat allocations, plan tiers, and platform user credentials."
        action={
          <div className="flex gap-2">
            <Button onClick={fetchData} variant="outline" size="sm" className="gap-2">
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            <Button onClick={() => setInviteOpen(true)} size="sm" className="gap-2">
              <Plus className="h-4 w-4" /> Provision User
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex border-b border-border">
        <button
          onClick={() => setActiveTab("tenants")}
          className={`px-4 py-2 text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === "tenants"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Building2 className="h-4 w-4" />
          Workspaces &amp; Tenants ({tenants.length})
        </button>
        <button
          onClick={() => setActiveTab("users")}
          className={`px-4 py-2 text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === "users"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Users className="h-4 w-4" />
          All Platform Users ({users.length})
        </button>
      </div>

      {/* Search Input */}
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={activeTab === "tenants" ? "Search organizations, IDs..." : "Search users, emails..."}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-8"
        />
      </div>

      {/* Tab Content: Tenants */}
      {activeTab === "tenants" && (
        <Card className="border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Registered Workspaces</span>
              <Badge variant="outline" className="font-mono text-xs font-normal">
                Total MRR: ${tenants.reduce((acc, t) => acc + (t.metrics?.estimatedMonthlySpend || 0), 0)}
              </Badge>
            </CardTitle>
            <CardDescription>
              Micro-manage tenant quotas, toggle access suspensions, and grant complimentary plan upgrades.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredTenants.length === 0 ? (
              <div className="text-center py-12 text-sm text-muted-foreground">
                No organizations matching search query.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Organization</TableHead>
                      <TableHead>Tier &amp; Status</TableHead>
                      <TableHead>Competitor Quota</TableHead>
                      <TableHead>Seats / Pages</TableHead>
                      <TableHead>Primary Owner</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTenants.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell>
                          <div className="font-medium text-foreground">{t.name}</div>
                          <div className="text-xs font-mono text-muted-foreground">{t.id}</div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="outline"
                              className={
                                t.tier === "enterprise"
                                  ? "bg-purple-500/10 text-purple-400 border-purple-500/30"
                                  : t.tier === "pro"
                                    ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                                    : "bg-muted text-muted-foreground"
                              }
                            >
                              {t.tier.toUpperCase()}
                            </Badge>
                            <Badge
                              variant="outline"
                              className={
                                t.status === "active"
                                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                  : "bg-destructive/10 text-destructive border-destructive/30"
                              }
                            >
                              {t.status}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm font-medium">
                            {t.metrics.competitorsCount} / {t.maxCompetitorsLimit}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {Math.round((t.metrics.competitorsCount / (t.maxCompetitorsLimit || 1)) * 100)}% capacity
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs space-y-0.5">
                            <div>{t.metrics.membersCount} active seat(s)</div>
                            <div className="text-muted-foreground">{t.metrics.monitoredPagesCount} target pages</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-mono">{t.ownerEmail}</div>
                          <div className="text-[10px] text-muted-foreground">
                            Created {new Date(t.createdAt).toLocaleDateString()}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs gap-1"
                              onClick={() => {
                                setEditTenant(t);
                                setEditTier(t.tier);
                                setEditMaxComps(t.maxCompetitorsLimit);
                              }}
                            >
                              <Sliders className="h-3 w-3" /> Edit Quota
                            </Button>
                            <Button
                              size="sm"
                              variant={t.status === "active" ? "destructive" : "secondary"}
                              className="h-7 text-xs"
                              disabled={updatingId === t.id}
                              onClick={() => handleToggleTenantStatus(t)}
                            >
                              {updatingId === t.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : t.status === "active" ? (
                                "Suspend"
                              ) : (
                                "Restore"
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs gap-1 text-primary hover:bg-primary/10"
                              onClick={() => handleImpersonateTenant(t)}
                            >
                              <ExternalLink className="h-3 w-3" /> Impersonate
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab Content: Users */}
      {activeTab === "users" && (
        <Card className="border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">All Registered User Accounts</CardTitle>
            <CardDescription>
              View authentication logs, assign roles, and manage user login credentials.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="text-center py-12 text-sm text-muted-foreground">
                No users matching search query.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User Name &amp; Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Organization</TableHead>
                    <TableHead>Last Login</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="font-medium text-foreground">{u.name}</div>
                        <div className="text-xs font-mono text-muted-foreground">{u.email}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs uppercase">
                          {u.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            u.status === "active"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                              : "bg-destructive/10 text-destructive border-destructive/30"
                          }
                        >
                          {u.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground">
                        {u.orgId || "Global"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : "Never"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Edit Tenant Dialog */}
      {editTenant && (
        <Dialog open={Boolean(editTenant)} onOpenChange={(open) => !open && setEditTenant(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Tenant: {editTenant.name}</DialogTitle>
              <DialogDescription>
                Override subscription tier or assign custom enterprise resource quotas.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-3">
              <div className="space-y-1.5">
                <Label>Subscription Tier</Label>
                <select
                  value={editTier}
                  onChange={(e) => setEditTier(e.target.value)}
                  className="w-full bg-background border rounded-md px-3 py-2 text-sm"
                >
                  <option value="starter">Starter ($0)</option>
                  <option value="pro">Pro Intelligence ($49/mo)</option>
                  <option value="enterprise">Enterprise Custom ($199/mo)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Maximum Competitors Limit</Label>
                <Input
                  type="number"
                  value={editMaxComps}
                  onChange={(e) => setEditMaxComps(parseInt(e.target.value, 10) || 0)}
                />
                <p className="text-xs text-muted-foreground">
                  Default: Starter = 3, Pro = 15, Enterprise = 999.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditTenant(null)}>
                Cancel
              </Button>
              <Button onClick={handleSaveTenantQuota} disabled={savingTenant}>
                {savingTenant ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Changes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Provision User Modal */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Provision New User</DialogTitle>
            <DialogDescription>
              Add a team member or administrator directly to the platform.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-1.5">
              <Label>Full Name</Label>
              <Input
                placeholder="Jane Doe"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email Address</Label>
              <Input
                type="email"
                placeholder="jane@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>System Role</Label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as "user" | "admin")}
                className="w-full bg-background border rounded-md px-3 py-2 text-sm"
              >
                <option value="user">User</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!inviteEmail) {
                  toast.error("Email required");
                  return;
                }
                setInviting(true);
                try {
                  const res = await fetch("/api/admin/users/invite", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: inviteEmail, name: inviteName, role: inviteRole }),
                  });
                  const json = await res.json();
                  if (json.success) {
                    toast.success("User provisioned successfully");
                    setInviteOpen(false);
                    fetchData();
                  } else {
                    toast.error(json.error || "Failed to provision user");
                  }
                } catch {
                  toast.error("Error provisioning user");
                } finally {
                  setInviting(false);
                }
              }}
              disabled={inviting}
            >
              {inviting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Provision"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
