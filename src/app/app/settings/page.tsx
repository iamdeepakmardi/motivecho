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
import { toast } from "sonner";
import { Loader2, User, Bell, Key, Webhook } from "lucide-react";

interface NotificationSettings {
  highImpactEmail: boolean;
  weeklyDigestEmail: boolean;
  competitorAddedEmail: boolean;
  slackWebhookUrl?: string;
  discordWebhookUrl?: string;
}

export default function Settings() {
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Profile Form State
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Notification & Webhook State
  const [settings, setSettings] = useState<NotificationSettings>({
    highImpactEmail: true,
    weeklyDigestEmail: true,
    competitorAddedEmail: false,
    slackWebhookUrl: "",
    discordWebhookUrl: "",
  });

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
        }
        if (settingsRes.success && settingsRes.data) {
          setSettings(settingsRes.data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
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

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Settings"
        description="Manage your account preferences, authentication credentials, and notification channels."
      />

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Profile & Password Section */}
          <form onSubmit={handleProfileSave} className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <User className="h-5 w-5 text-primary" />
                  <CardTitle>Account Profile</CardTitle>
                </div>
                <CardDescription>
                  Update your display name and email address.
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
                    <span className="text-sm font-semibold">Change Password</span>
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
                    {savingProfile && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Save Profile
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>

          {/* Email Notifications & Webhooks Section */}
          <form onSubmit={handleSettingsSave} className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-primary" />
                  <CardTitle>Email Notifications</CardTitle>
                </div>
                <CardDescription>
                  Configure automated intelligence digests and instant high-impact triggers.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base">High Impact Alert Emails</Label>
                    <p className="text-sm text-muted-foreground">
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
                    <Label className="text-base">Weekly Strategic Digest</Label>
                    <p className="text-sm text-muted-foreground">
                      Receive an executive summary every Monday morning with competitive trends.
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
                      Notify me when workspace team members add a new competitor.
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
                  Stream real-time high-impact alerts into your team&apos;s Slack and Discord channels.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="slack-url">Slack Incoming Webhook URL</Label>
                  <Input
                    id="slack-url"
                    placeholder="https://hooks.slack.com/services/..."
                    value={settings.slackWebhookUrl || ""}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, slackWebhookUrl: e.target.value }))
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Create an Incoming Webhook in your Slack workspace to receive formatted cards.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="discord-url">Discord Webhook URL</Label>
                  <Input
                    id="discord-url"
                    placeholder="https://discord.com/api/webhooks/..."
                    value={settings.discordWebhookUrl || ""}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, discordWebhookUrl: e.target.value }))
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Paste a Discord Channel Webhook URL to stream alerts directly into a private channel.
                  </p>
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={savingSettings}>
                    {savingSettings && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Save Notification Settings
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </div>
      )}
    </div>
  );
}
