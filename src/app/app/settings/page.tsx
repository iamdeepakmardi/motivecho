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
      a.download = `motivecho-export-${new Date().toISOString().split("T")[0]}.json`;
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
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-6">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-4 dark:border-neutral-800">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-neutral-100">
                    <User className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-display font-medium text-lg text-neutral-900 dark:text-neutral-100 tracking-tight">Account Profile</h3>
                    <p className="text-xs text-neutral-500">
                      Update your identity details and authentication credentials.
                    </p>
                  </div>
                </div>
                <span className="capitalize text-[11px] font-mono font-medium px-2 py-0.5 rounded-md border border-neutral-200 bg-neutral-100 text-neutral-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400">
                  Role: {currentRole}
                </span>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Full Name</Label>
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jane Doe"
                      required
                      className="rounded-lg border-neutral-200 dark:border-neutral-800"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Email Address</Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jane@company.com"
                      required
                      className="rounded-lg border-neutral-200 dark:border-neutral-800"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-mono font-medium uppercase tracking-wider text-neutral-500">
                    <Key className="h-3.5 w-3.5" />
                    <span>Change Password</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="current-password" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Current Password</Label>
                      <Input
                        id="current-password"
                        type="password"
                        placeholder="••••••••"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="rounded-lg border-neutral-200 dark:border-neutral-800"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="new-password" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">New Password</Label>
                      <Input
                        id="new-password"
                        type="password"
                        placeholder="••••••••"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="rounded-lg border-neutral-200 dark:border-neutral-800"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 text-xs font-medium dark:hover:ring-neutral-800"
                  >
                    {savingProfile && (
                      <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                    )}
                    Save Profile
                  </Button>
                </div>
              </div>
            </div>
          </form>

          {/* 2. Email Notifications & Webhooks Section */}
          <form onSubmit={handleSettingsSave} className="space-y-6">
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-6">
              <div className="flex items-center gap-3 border-b border-neutral-100 pb-4 dark:border-neutral-800">
                <div className="h-8 w-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-neutral-100">
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display font-medium text-lg text-neutral-900 dark:text-neutral-100 tracking-tight">Email Notifications</h3>
                  <p className="text-xs text-neutral-500">
                    Configure automated intelligence digests and instant high-impact triggers.
                  </p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                      High Impact Alert Emails
                    </Label>
                    <p className="text-xs text-neutral-500">
                      Dispatch immediate AI intelligence briefs when critical competitor changes occur.
                    </p>
                  </div>
                  <Switch
                    checked={settings.highImpactEmail}
                    onCheckedChange={() => toggle("highImpactEmail")}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                      Weekly Strategic Digest
                    </Label>
                    <p className="text-xs text-neutral-500">
                      Receive an executive summary every Monday morning with category trends.
                    </p>
                  </div>
                  <Switch
                    checked={settings.weeklyDigestEmail}
                    onCheckedChange={() => toggle("weeklyDigestEmail")}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                      Competitor Additions
                    </Label>
                    <p className="text-xs text-neutral-500">
                      Receive notifications when new competitors are added to your tracking radar.
                    </p>
                  </div>
                  <Switch
                    checked={settings.competitorAddedEmail}
                    onCheckedChange={() => toggle("competitorAddedEmail")}
                  />
                </div>
              </div>
            </div>

            {/* Instant Webhooks */}
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-6">
              <div className="flex items-center gap-3 border-b border-neutral-100 pb-4 dark:border-neutral-800">
                <div className="h-8 w-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-neutral-100">
                  <Webhook className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display font-medium text-lg text-neutral-900 dark:text-neutral-100 tracking-tight">Integrations &amp; Webhooks</h3>
                  <p className="text-xs text-neutral-500">
                    Stream real-time high-impact alerts into your Slack and Discord channels.
                  </p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="slack-url" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                      Slack Incoming Webhook URL
                    </Label>
                    {settings.slackWebhookUrl && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1.5 rounded-lg border-neutral-200 hover:bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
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
                    className="rounded-lg border-neutral-200 dark:border-neutral-800"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Create an Incoming Webhook in your Slack app settings to receive formatted intelligence cards.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="discord-url" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                      Discord Channel Webhook URL
                    </Label>
                    {settings.discordWebhookUrl && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1.5 rounded-lg border-neutral-200 hover:bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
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
                    className="rounded-lg border-neutral-200 dark:border-neutral-800"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Paste a Discord Channel Webhook URL to stream alerts directly into a private channel.
                  </p>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    disabled={savingSettings}
                    className="rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 text-xs font-medium dark:hover:ring-neutral-800"
                  >
                    {savingSettings && (
                      <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                    )}
                    Save Notification Settings
                  </Button>
                </div>
              </div>
            </div>
          </form>

          {/* 3. Data Privacy & Compliance */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-4">
            <div className="flex items-center gap-3 border-b border-neutral-100 pb-4 dark:border-neutral-800">
              <div className="h-8 w-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-neutral-100">
                <Download className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display font-medium text-lg text-neutral-900 dark:text-neutral-100 tracking-tight">Data Privacy &amp; Portability</h3>
                <p className="text-xs text-neutral-500">
                  Download a complete portable archive of all your tracked competitors, visual diffs, and intelligence reports.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
              <div>
                <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">Export Workspace Data</p>
                <p className="text-xs text-neutral-500">
                  Includes full history of competitors, snapshot records, and AI-generated insights as JSON.
                </p>
              </div>
              <Button
                variant="outline"
                onClick={handleExportData}
                disabled={exporting}
                className="gap-2 shrink-0 rounded-lg border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-900 text-xs font-medium dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-800"
              >
                {exporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Export Data (JSON)
              </Button>
            </div>
          </div>

          {/* 4. Danger Zone: Delete Account */}
          <div className="rounded-2xl border border-red-200/80 bg-red-50/30 p-6 sm:p-8 shadow-xs dark:bg-red-950/20 dark:border-red-800/40 space-y-4">
            <div className="flex items-center gap-3 border-b border-red-200/50 pb-4 dark:border-red-800/30">
              <div className="h-8 w-8 rounded-lg bg-red-100 dark:bg-red-900/50 flex items-center justify-center text-red-700 dark:text-red-400">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display font-medium text-lg text-red-700 dark:text-red-400 tracking-tight">Danger Zone</h3>
                <p className="text-xs text-red-600/80 dark:text-red-400/80">
                  Permanently delete your account, workspace, monitored competitors, and historical timeline snapshots.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
              <div>
                <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                  Delete Workspace &amp; Account
                </p>
                <p className="text-xs text-neutral-500">
                  Once deleted, this data cannot be recovered. All monitoring jobs will be terminated immediately.
                </p>
              </div>
              <Button
                variant="destructive"
                onClick={() => setDeleteOpen(true)}
                className="shrink-0 rounded-lg text-xs font-medium"
              >
                Delete Account
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Account Confirmation Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="rounded-2xl border border-neutral-200/80 dark:border-neutral-800 dark:bg-neutral-900">
          <DialogHeader>
            <DialogTitle className="text-red-600 dark:text-red-400 flex items-center gap-2 font-display font-medium">
              <ShieldAlert className="h-5 w-5" />
              Confirm Account Deletion
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-500 leading-relaxed">
              This action is permanent and cannot be undone. All monitored
              competitors, historical snapshots, visual diffs, and reports will
              be permanently erased.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Please type{" "}
              <strong className="text-neutral-900 dark:text-neutral-100 font-mono">DELETE</strong> to
              confirm:
            </p>
            <Input
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              className="font-mono rounded-lg border-neutral-200 dark:border-neutral-800 text-sm"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                setDeleteOpen(false);
                setDeleteConfirmText("");
              }}
              className="rounded-lg border-neutral-200 text-xs"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteConfirmText !== "DELETE" || deletingAccount}
              onClick={handleDeleteAccount}
              className="rounded-lg text-xs"
            >
              {deletingAccount && (
                <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
              )}
              Permanently Delete Everything
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
