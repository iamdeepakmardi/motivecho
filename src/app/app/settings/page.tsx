"use client";

import { useEffect, useState, useCallback } from "react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Loader2,
  User,
  Bell,
  Key,
  Webhook,
  Users,
  UserPlus,
  Trash2,
  Download,
  ShieldAlert,
  Send,
} from "lucide-react";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/mock-data/store";

interface NotificationSettings {
  highImpactEmail: boolean;
  weeklyDigestEmail: boolean;
  competitorAddedEmail: boolean;
  slackWebhookUrl?: string;
  discordWebhookUrl?: string;
}

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: "admin" | "user" | "viewer";
  status: string;
  createdAt: string;
  lastLoginAt?: string;
}

export default function Settings() {
  const router = useRouter();
  const { logout, userName, userEmail } = useAppStore();

  const [loading, setLoading] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Profile Form State initialized from store
  const [name, setName] = useState(userName || "");
  const [email, setEmail] = useState(userEmail || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [currentRole, setCurrentRole] = useState("user");

  // Keep name & email updated when store loads
  useEffect(() => {
    if (userName && !name) setName(userName);
    if (userEmail && !email) setEmail(userEmail);
  }, [userName, userEmail, name, email]);

  // Notification & Webhook State
  const [settings, setSettings] = useState<NotificationSettings>({
    highImpactEmail: true,
    weeklyDigestEmail: true,
    competitorAddedEmail: false,
    slackWebhookUrl: "",
    discordWebhookUrl: "",
  });

  // Team Management State
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "user" | "viewer">(
    "user",
  );

  // Webhook Testing State
  const [testingSlack, setTestingSlack] = useState(false);
  const [testingDiscord, setTestingDiscord] = useState(false);

  // Account Data & Deletion State
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  const fetchTeamMembers = useCallback(async () => {
    setLoadingMembers(true);
    try {
      const res = await fetch("/api/team/members");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setMembers(json.data);
      }
    } catch {
      // Non-blocking
    } finally {
      setLoadingMembers(false);
    }
  }, []);

  // Load current profile, settings, and team on mount
  useEffect(() => {
    Promise.all([
      fetch("/api/auth/profile").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
      fetch("/api/team/members").then((r) => r.json()),
    ])
      .then(([profileRes, settingsRes, teamRes]) => {
        if (profileRes.success && profileRes.data) {
          setName(profileRes.data.name || "");
          setEmail(profileRes.data.email || "");
          setCurrentRole(profileRes.data.role || "user");
        }
        if (settingsRes.success && settingsRes.data) {
          setSettings(settingsRes.data);
        }
        if (teamRes.success && Array.isArray(teamRes.data)) {
          setMembers(teamRes.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        setLoading(false);
        setLoadingMembers(false);
      });
  }, []);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success("Profile Updated", {
          description: "Your profile information has been saved.",
        });
        setCurrentPassword("");
        setNewPassword("");
      } else {
        toast.error("Profile update failed", {
          description: data.error || "Please check your current password.",
        });
      }
    } catch {
      toast.error("Network error saving profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSettingsSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Settings Saved", {
          description: "Notification preferences and webhooks updated.",
        });
      } else {
        toast.error("Failed to save settings", {
          description: data.error || "Please try again.",
        });
      }
    } catch {
      toast.error("Network error saving settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const toggle = (key: keyof NotificationSettings) => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim()) {
      toast.error("Please enter a name and email address");
      return;
    }

    setInviting(true);
    try {
      const res = await fetch("/api/team/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: inviteName.trim(),
          email: inviteEmail.trim(),
          role: inviteRole,
        }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success("Invitation Sent", {
          description: `Invitation sent to ${inviteEmail}`,
        });
        setInviteOpen(false);
        setInviteName("");
        setInviteEmail("");
        setInviteRole("user");
        fetchTeamMembers();
      } else {
        toast.error("Failed to invite member", { description: data.error });
      }
    } catch {
      toast.error("Network error inviting team member.");
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (
    memberId: string,
    newRole: "admin" | "user" | "viewer",
  ) => {
    try {
      const res = await fetch(`/api/team/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Role updated", { description: data.message });
        fetchTeamMembers();
      } else {
        toast.error("Role update failed", { description: data.error });
      }
    } catch {
      toast.error("Network error updating member role.");
    }
  };

  const handleRemoveMember = async (memberId: string, memberEmail: string) => {
    if (
      !confirm(
        `Are you sure you want to remove ${memberEmail} from your workspace?`,
      )
    ) {
      return;
    }

    try {
      const res = await fetch(`/api/team/members/${memberId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Member removed", {
          description: `${memberEmail} has been removed.`,
        });
        fetchTeamMembers();
      } else {
        toast.error("Failed to remove member", { description: data.error });
      }
    } catch {
      toast.error("Network error removing member.");
    }
  };

  const handleTestWebhook = async (type: "slack" | "discord") => {
    const url =
      type === "slack" ? settings.slackWebhookUrl : settings.discordWebhookUrl;
    if (!url) {
      toast.error(
        `Please enter a ${type === "slack" ? "Slack" : "Discord"} webhook URL first.`,
      );
      return;
    }

    if (type === "slack") setTestingSlack(true);
    else setTestingDiscord(true);

    try {
      const res = await fetch("/api/settings/test-webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, url }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Webhook Test Successful!", {
          description: `Test alert delivered to your ${type === "slack" ? "Slack" : "Discord"} channel.`,
        });
      } else {
        toast.error("Webhook Test Failed", { description: data.error });
      }
    } catch {
      toast.error("Network error testing webhook.");
    } finally {
      if (type === "slack") setTestingSlack(false);
      else setTestingDiscord(false);
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const res = await fetch("/api/account/export");
      const json = await res.json();
      if (json.success && json.data) {
        const dataStr =
          "data:text/json;charset=utf-8," +
          encodeURIComponent(JSON.stringify(json.data, null, 2));
        const downloadAnchor = document.createElement("a");
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute(
          "download",
          `competitor-radar-export-${format(new Date(), "yyyy-MM-dd")}.json`,
        );
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
        toast.success("Export Downloaded", {
          description: "All workspace intelligence data exported as JSON.",
        });
      } else {
        toast.error("Failed to export data", { description: json.error });
      }
    } catch {
      toast.error("Network error exporting account data.");
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "DELETE MY ACCOUNT") {
      toast.error('Please type "DELETE MY ACCOUNT" exactly to confirm.');
      return;
    }

    setDeletingAccount(true);
    try {
      const res = await fetch("/api/account/export", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "DELETE MY ACCOUNT" }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Account Deleted", {
          description:
            "Your account and workspace data have been permanently removed.",
        });
        logout();
        router.push("/login");
      } else {
        toast.error("Account deletion failed", { description: json.error });
      }
    } catch {
      toast.error("Network error deleting account.");
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl pb-16">
      <PageHeader
        title="Settings"
        description="Manage your account profile, team collaboration, notification channels, and workspace privacy."
      />

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* 1. Profile & Password Section */}
          <form onSubmit={handleProfileSave} className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <User className="h-5 w-5 text-primary" />
                  <CardTitle>Account Profile</CardTitle>
                </div>
                <CardDescription>
                  Update your display name, email address, and sign-in password.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Full Name</Label>
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address</Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="pt-4 border-t space-y-4">
                  <div className="flex items-center gap-2">
                    <Key className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-semibold">
                      Change Password
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="current-pw">Current Password</Label>
                      <Input
                        id="current-pw"
                        type="password"
                        placeholder="••••••••"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="new-pw">New Password</Label>
                      <Input
                        id="new-pw"
                        type="password"
                        placeholder="At least 6 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={savingProfile}>
                    {savingProfile && (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    )}
                    Save Profile
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>

          {/* 2. Workspace Team Members Section */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  <CardTitle>Team Collaboration</CardTitle>
                </div>
                <CardDescription>
                  Invite colleagues to collaborate on competitor intelligence in
                  this workspace.
                </CardDescription>
              </div>
              <Button
                onClick={() => setInviteOpen(true)}
                disabled={currentRole === "viewer"}
                size="sm"
                className="gap-1.5"
              >
                <UserPlus className="h-4 w-4" />
                Invite Member
              </Button>
            </CardHeader>
            <CardContent>
              {loadingMembers ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : members.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No other members in this workspace yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {members.map((member) => (
                      <TableRow key={member.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium text-sm">{member.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {member.email}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {currentRole === "admin" ? (
                            <Select
                              value={member.role}
                              onValueChange={(val) => {
                                if (val) handleRoleChange(member.id, val as "admin" | "user" | "viewer");
                              }}
                            >
                              <SelectTrigger className="h-8 w-[110px] text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="admin">Admin</SelectItem>
                                <SelectItem value="user">Member</SelectItem>
                                <SelectItem value="viewer">Viewer</SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <Badge
                              variant="outline"
                              className="capitalize text-xs"
                            >
                              {member.role}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {member.createdAt
                            ? format(new Date(member.createdAt), "MMM d, yyyy")
                            : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          {currentRole === "admin" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() =>
                                handleRemoveMember(member.id, member.email)
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* 3. Email Notifications & Webhooks Section */}
          <form onSubmit={handleSettingsSave} className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-primary" />
                  <CardTitle>Email Notifications</CardTitle>
                </div>
                <CardDescription>
                  Configure automated intelligence digests and instant
                  high-impact triggers.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base">
                      High Impact Alert Emails
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Dispatch immediate AI intelligence briefs when critical
                      competitor changes occur.
                    </p>
                  </div>
                  <Switch
                    checked={settings.highImpactEmail}
                    onCheckedChange={() => toggle("highImpactEmail")}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base">Weekly Strategic Digest</Label>
                    <p className="text-sm text-muted-foreground">
                      Receive an executive summary every Monday morning with
                      category trends.
                    </p>
                  </div>
                  <Switch
                    checked={settings.weeklyDigestEmail}
                    onCheckedChange={() => toggle("weeklyDigestEmail")}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base">Competitor Additions</Label>
                    <p className="text-sm text-muted-foreground">
                      Notify me when workspace team members add a new
                      competitor.
                    </p>
                  </div>
                  <Switch
                    checked={settings.competitorAddedEmail}
                    onCheckedChange={() => toggle("competitorAddedEmail")}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Instant Webhooks */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Webhook className="h-5 w-5 text-primary" />
                  <CardTitle>Integrations & Webhooks</CardTitle>
                </div>
                <CardDescription>
                  Stream real-time high-impact alerts into your team&apos;s
                  Slack and Discord channels.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="slack-url">
                      Slack Incoming Webhook URL
                    </Label>
                    {settings.slackWebhookUrl && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1.5"
                        disabled={testingSlack}
                        onClick={() => handleTestWebhook("slack")}
                      >
                        {testingSlack ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Send className="h-3 w-3" />
                        )}
                        Test Slack Payload
                      </Button>
                    )}
                  </div>
                  <Input
                    id="slack-url"
                    placeholder="https://hooks.slack.com/services/..."
                    value={settings.slackWebhookUrl || ""}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        slackWebhookUrl: e.target.value,
                      }))
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Create an Incoming Webhook in your Slack app settings to
                    receive formatted intelligence cards.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="discord-url">
                      Discord Channel Webhook URL
                    </Label>
                    {settings.discordWebhookUrl && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1.5"
                        disabled={testingDiscord}
                        onClick={() => handleTestWebhook("discord")}
                      >
                        {testingDiscord ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Send className="h-3 w-3" />
                        )}
                        Test Discord Payload
                      </Button>
                    )}
                  </div>
                  <Input
                    id="discord-url"
                    placeholder="https://discord.com/api/webhooks/..."
                    value={settings.discordWebhookUrl || ""}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        discordWebhookUrl: e.target.value,
                      }))
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Paste a Discord Channel Webhook URL to stream alerts
                    directly into a private channel.
                  </p>
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={savingSettings}>
                    {savingSettings && (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    )}
                    Save Notification Settings
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>

          {/* 4. Data Privacy & Compliance (GDPR/CCPA) */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Download className="h-5 w-5 text-primary" />
                <CardTitle>Data Privacy & Portability</CardTitle>
              </div>
              <CardDescription>
                Download a complete portable archive of all your tracked
                competitors, visual diffs, and intelligence reports.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Export Workspace Data</p>
                <p className="text-xs text-muted-foreground">
                  Includes full history of competitors, snapshot records, and
                  AI-generated insights as JSON.
                </p>
              </div>
              <Button
                variant="outline"
                onClick={handleExportData}
                disabled={exporting}
                className="gap-2 shrink-0"
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Export Data (JSON)
              </Button>
            </CardContent>
          </Card>

          {/* 5. Danger Zone: Delete Account */}
          <Card className="border-destructive/30 bg-destructive/5">
            <CardHeader>
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-destructive" />
                <CardTitle className="text-destructive">Danger Zone</CardTitle>
              </div>
              <CardDescription>
                Permanently delete your account, workspace, monitored
                competitors, and historical timeline snapshots.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Delete Workspace & Account
                </p>
                <p className="text-xs text-muted-foreground">
                  Once deleted, this data cannot be recovered. All monitoring
                  jobs will be terminated immediately.
                </p>
              </div>
              <Button
                variant="destructive"
                onClick={() => setDeleteOpen(true)}
                className="shrink-0"
              >
                Delete Account
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Invite Member Dialog */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <form onSubmit={handleInviteMember}>
            <DialogHeader>
              <DialogTitle>Invite Workspace Member</DialogTitle>
              <DialogDescription>
                Send an invitation to join your workspace and monitor
                competitive changes.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="invite-name">Full Name</Label>
                <Input
                  id="invite-name"
                  placeholder="Jane Doe"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="invite-email">Work Email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="colleague@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="invite-role">Workspace Role</Label>
                <Select
                  value={inviteRole}
                  onValueChange={(val) => {
                    if (val) setInviteRole(val as "admin" | "user" | "viewer");
                  }}
                >
                  <SelectTrigger id="invite-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">
                      Member (Can add competitors & generate reports)
                    </SelectItem>
                    <SelectItem value="admin">
                      Admin (Full workspace control & team management)
                    </SelectItem>
                    <SelectItem value="viewer">
                      Viewer (Read-only access)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setInviteOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={inviting}>
                {inviting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Send Invitation
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Account Confirmation Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <ShieldAlert className="h-5 w-5" />
              Delete Account & Workspace
            </DialogTitle>
            <DialogDescription>
              This action is permanent and cannot be undone. All competitor
              data, screenshots, and alerts will be erased forever.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm">
              Please type{" "}
              <strong className="text-destructive font-mono">
                DELETE MY ACCOUNT
              </strong>{" "}
              to confirm:
            </p>
            <Input
              placeholder="DELETE MY ACCOUNT"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDeleteOpen(false);
                setDeleteConfirmText("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteAccount}
              disabled={
                deletingAccount || deleteConfirmText !== "DELETE MY ACCOUNT"
              }
            >
              {deletingAccount && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Permanently Delete Everything
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
