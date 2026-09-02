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
import { Loader2 } from "lucide-react";
import { useAppStore } from "@/lib/mock-data/store";

interface NotificationSettings {
  highImpactEmail: boolean;
  weeklyDigestEmail: boolean;
  competitorAddedEmail: boolean;
}

export default function Settings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const { resetEverything } = useAppStore();
  const [settings, setSettings] = useState<NotificationSettings>({
    highImpactEmail: true,
    weeklyDigestEmail: true,
    competitorAddedEmail: false,
  });

  const handleResetAll = async () => {
    if (!window.confirm("Are you sure you want to reset all data and screenshots to fresh baseline state?")) {
      return;
    }
    setIsResetting(true);
    try {
      const ok = await resetEverything();
      if (ok) {
        toast.success("System Reset Complete", {
          description: "All competitor data, changes, and before/after screenshots have been reset to fresh baseline.",
        });
      } else {
        toast.error("Reset failed", { description: "Could not reset database." });
      }
    } catch {
      toast.error("Network error during reset");
    } finally {
      setIsResetting(false);
    }
  };

  // Load current settings from API on mount
  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.data) {
          setSettings(data.data);
        }
      })
      .catch(() => {
        // Silently use defaults
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Settings saved", {
          description: "Your preferences have been updated.",
        });
      } else {
        toast.error("Failed to save settings", {
          description: data.error || "Please try again.",
        });
      }
    } catch {
      toast.error("Network error", { description: "Could not save settings." });
    } finally {
      setSaving(false);
    }
  };

  const toggle = (key: keyof NotificationSettings) => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Settings"
        description="Manage your account preferences and notification settings."
      />

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
              <CardDescription>
                Manage your personal information.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input id="name" defaultValue="Jane Doe" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  defaultValue="jane@example.com"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notifications</CardTitle>
              <CardDescription>
                Configure how and when you receive alerts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>High Impact Alerts</Label>
                  <p className="text-sm text-muted-foreground">
                    Receive immediate email notifications for high impact
                    changes.
                  </p>
                </div>
                <Switch
                  checked={settings.highImpactEmail}
                  onCheckedChange={() => toggle("highImpactEmail")}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Weekly Digest</Label>
                  <p className="text-sm text-muted-foreground">
                    Receive a weekly summary report every Monday morning.
                  </p>
                </div>
                <Switch
                  checked={settings.weeklyDigestEmail}
                  onCheckedChange={() => toggle("weeklyDigestEmail")}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Competitor Additions</Label>
                  <p className="text-sm text-muted-foreground">
                    Notify me when my team adds a new competitor.
                  </p>
                </div>
                <Switch
                  checked={settings.competitorAddedEmail}
                  onCheckedChange={() => toggle("competitorAddedEmail")}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </form>
      )}

      {/* System & Demo Data Reset */}
      <Card className="border-destructive/30 bg-destructive/5">
        <CardHeader>
          <CardTitle className="text-destructive flex items-center gap-2">
            Reset Demo Data &amp; Screenshots
          </CardTitle>
          <CardDescription>
            Restore the database, competitors, detected changes, and screenshots to the initial high-resolution baseline state.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="text-sm text-muted-foreground">
            This will wipe any cached scans, re-seed the full competitive intelligence dataset, and refresh all before/after screenshot comparisons.
          </div>
          <Button
            variant="destructive"
            disabled={isResetting}
            onClick={handleResetAll}
            className="shrink-0 gap-1.5"
          >
            {isResetting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Resetting Data...
              </>
            ) : (
              "Reset Everything"
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
