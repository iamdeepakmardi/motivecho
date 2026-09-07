"use client";

import { useEffect, useState } from "react";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Loader2,
  User,
  Bell,
  Key,
  Webhook,
  Download,
  ShieldAlert,
  Send,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/mock-data/store";
import { SubscriptionBillingCard } from "@/components/billing/SubscriptionBillingCard";

interface NotificationSettings {
  highImpactEmail: boolean;
  weeklyDigestEmail: boolean;
  competitorAddedEmail: boolean;
  slackWebhookUrl?: string;
  discordWebhookUrl?: string;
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

  // Notification & Webhook State
  const [settings, setSettings] = useState<NotificationSettings>({
    highImpactEmail: true,
    weeklyDigestEmail: true,
    competitorAddedEmail: false,
    slackWebhookUrl: "",
    discordWebhookUrl: "",
  });

  // Webhook Testing State
  const [testingSlack, setTestingSlack] = useState(false);
  const [testingDiscord, setTestingDiscord] = useState(false);

  // Account Data & Deletion State
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Load current profile and settings on mount
  useEffect(() => {
    Promise.all([
      fetch("/api/auth/profile").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ])
      .then(([profileRes, settingsRes]) => {
        if (profileRes.success && profileRes.data) {
          setName(profileRes.data.name || "");
          setEmail(profileRes.data.email || "");
          setCurrentRole(profileRes.data.role || "user");
        }
        if (settingsRes.success && settingsRes.data) {
          setSettings(settingsRes.data);
        }
      })
      .catch((err) => {
        console.warn("Failed loading settings:", err);
      });
  }, []);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);

    try {
      const payload: Record<string, string> = { name, email };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `competitor-radar-export-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
      toast.success("Export Complete", {
        description: "All workspace intelligence data exported as JSON.",
      });
    } catch {
      toast.error("Failed to export workspace data. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "DELETE") {
      toast.error('Type "DELETE" to confirm account removal');
      return;
    }

    setDeletingAccount(true);
    try {
      const res = await fetch("/api/account/delete", { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        toast.success("Account Terminated", {
          description:
            "Your account and workspace data have been permanently removed.",
        });
        logout();
        router.push("/");
      } else {
        toast.error("Account deletion failed", { description: data.error });
      }
    } catch {
      toast.error("Network error deleting account.");
    } finally {
      setDeletingAccount(false);
      setDeleteOpen(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Workspace Settings"
        description="Manage your account profile, notification preferences, integration webhooks, and privacy."
      />

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Subscription & Billing Section */}
          <SubscriptionBillingCard />

          {/* 1. User Profile Form */}
          <form onSubmit={handleProfileSave}>
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <User className="h-5 w-5 text-primary" />
                    <CardTitle>Account Profile</CardTitle>
                  </div>
                  <Badge variant="secondary" className="capitalize text-xs">
                    Role: {currentRole}
                  </Badge>
                </div>
                <CardDescription>
                  Update your identity details and authentication credentials.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Full Name</Label>
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jane Doe"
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
                      placeholder="jane@company.com"
                      required
                    />
                  </div>
                </div>

                <div className="pt-4 border-t space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Key className="h-4 w-4 text-muted-foreground" />
                    <span>Change Password</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="current-password">Current Password</Label>
                      <Input
                        id="current-password"
                        type="password"
                        placeholder="••••••••"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="new-password">New Password</Label>
                      <Input
                        id="new-password"
                        type="password"
                        placeholder="••••••••"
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

          {/* 2. Email Notifications & Webhooks Section */}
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
                      Receive notifications when new competitors are added to your tracking radar.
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
                  Stream real-time high-impact alerts into your Slack and Discord channels.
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

          {/* 3. Data Privacy & Compliance */}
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

          {/* 4. Danger Zone: Delete Account */}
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

      {/* Delete Account Confirmation Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <ShieldAlert className="h-5 w-5" />
              Confirm Account Deletion
            </DialogTitle>
            <DialogDescription>
              This action is permanent and cannot be undone. All monitored
              competitors, historical snapshots, visual diffs, and reports will
              be permanently erased.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm">
              Please type{" "}
              <strong className="text-foreground font-mono">DELETE</strong> to
              confirm:
            </p>
            <Input
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              className="font-mono"
            />
          </div>
          <DialogFooter>
            <Button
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
              disabled={deleteConfirmText !== "DELETE" || deletingAccount}
              onClick={handleDeleteAccount}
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
