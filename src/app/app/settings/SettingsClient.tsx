"use client";

import { useState } from "react";
import { AppHeader } from "@/components/dashboard/AppHeader";
import {
  Bell,
  CreditCard,
  Check,
  ArrowRight,
  Loader2,
  Send,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/utils";

interface SettingsProps {
  user: {
    id: string;
    email: string;
    name: string | null;
    plan: string;
    subscriptionStatus: string;
    currentPeriodEnd: Date | null;
    webhookUrl: string | null;
    emailAlertsEnabled: boolean;
  };
}

export function SettingsClient({ user }: SettingsProps) {
  const [webhookUrl, setWebhookUrl] = useState(user.webhookUrl || "");
  const [emailAlerts, setEmailAlerts] = useState(user.emailAlertsEnabled);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [billingLoading, setBillingLoading] = useState(false);

  const handleSaveNotifications = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWebhook(true);
    try {
      const res = await fetch("/api/settings/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl,
          emailAlertsEnabled: emailAlerts,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");
      toast.success("Notification preferences saved successfully");
    } catch (err: any) {
      toast.error(err.message || "Failed to save settings");
    } finally {
      setSavingWebhook(false);
    }
  };

  const handleTestWebhook = async () => {
    if (!webhookUrl.trim()) {
      toast.error("Please enter a webhook URL first");
      return;
    }
    setTestingWebhook(true);
    try {
      const res = await fetch("/api/settings/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl,
          testOnly: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Webhook test failed");
      toast.success("Test alert card sent to your webhook channel!");
    } catch (err: any) {
      toast.error(err.message || "Test failed");
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleUpgradeOrPortal = async () => {
    setBillingLoading(true);
    try {
      if (user.plan === "pro") {
        const res = await fetch("/api/billing/portal", { method: "POST" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Portal access failed");
        window.location.href = data.portalUrl;
      } else {
        const res = await fetch("/api/billing/checkout", { method: "POST" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Checkout failed");
        window.location.href = data.checkoutUrl;
      }
    } catch (err: any) {
      toast.error(err.message || "Billing operation failed");
      setBillingLoading(false);
    }
  };

  return (
    <>
      <AppHeader title="Account, Alerts & Billing" />

      <main className="p-6 sm:p-8 space-y-8 max-w-4xl">
        {/* Account Info */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs space-y-3">
          <h3 className="font-display font-bold text-base text-neutral-900">
            Account Profile
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-neutral-600">
            <div>
              <span className="text-neutral-400 block text-[11px]">Email Address</span>
              <span className="font-semibold text-neutral-900">{user.email}</span>
            </div>
            <div>
              <span className="text-neutral-400 block text-[11px]">User ID</span>
              <span className="font-mono text-neutral-600">{user.id}</span>
            </div>
          </div>
        </div>

        {/* Subscription & Billing (Dodo Payments) */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-2xs space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white">
                <CreditCard className="h-4 w-4" />
              </div>
              <h3 className="font-display font-bold text-base text-neutral-900">
                Subscription & Quota
              </h3>
            </div>
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                user.plan === "pro"
                  ? "bg-purple-100 text-purple-700 border border-purple-200"
                  : "bg-neutral-100 text-neutral-700 border border-neutral-200"
              }`}
            >
              {user.plan === "pro" ? "Pro Plan" : "Scout (Free)"}
            </span>
          </div>

          <div className="rounded-xl border border-neutral-100 bg-neutral-50/70 p-5 space-y-3">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="font-display font-bold text-lg text-neutral-900">
                  {user.plan === "pro" ? "$39 / month" : "$0 / forever free"}
                </p>
                <p className="text-xs text-neutral-600 mt-0.5">
                  {user.plan === "pro"
                    ? "Up to 25 competitors, hourly automated crawls, and sales counter-scripts."
                    : "Up to 2 competitors, daily automated crawls, 30-day history."}
                </p>
              </div>
              {user.currentPeriodEnd && (
                <span className="text-[11px] text-neutral-500 font-mono">
                  Renews: {formatDate(user.currentPeriodEnd)}
                </span>
              )}
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-neutral-700 pt-3 border-t border-neutral-200/60">
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>{user.plan === "pro" ? "25 competitors" : "2 competitors max"}</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>{user.plan === "pro" ? "Hourly crawl schedule" : "Daily crawl schedule"}</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Noise-suppression diff filter</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>{user.plan === "pro" ? "AI Decoded Motives & Counter-scripts" : "Basic email alerts"}</span>
              </li>
            </ul>
          </div>

          <div className="flex items-center justify-end">
            <button
              onClick={handleUpgradeOrPortal}
              disabled={billingLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-black bg-black px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 disabled:opacity-50 transition-all cursor-pointer"
            >
              {billingLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Connecting to Dodo Payments...</span>
                </>
              ) : user.plan === "pro" ? (
                <>
                  <span>Manage Billing & Invoices</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Upgrade to Pro Intelligence ($39/mo)</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Webhook Alerts & Notification Settings */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-2xs space-y-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-neutral-900">
                Alert Preferences & Team Webhooks
              </h3>
              <p className="text-xs text-neutral-500">
                Receive real-time alerts when competitors update pricing or messaging.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveNotifications} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
                Slack or Discord Incoming Webhook URL
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://hooks.slack.com/services/... or https://discord.com/api/webhooks/..."
                  className="flex-1 rounded-lg border border-neutral-200 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-4 focus:ring-neutral-100 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={handleTestWebhook}
                  disabled={testingWebhook}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-neutral-800 hover:border-neutral-400 transition-all cursor-pointer shrink-0"
                >
                  {testingWebhook ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Test Webhook</span>
                </button>
              </div>
              <p className="mt-1.5 text-xs text-neutral-500">
                When high-impact changes are detected, Motivecho dispatches structured cards with threat scores and sales counter-scripts.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <input
                id="emailAlerts"
                type="checkbox"
                checked={emailAlerts}
                onChange={(e) => setEmailAlerts(e.target.checked)}
                className="h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
              />
              <label htmlFor="emailAlerts" className="text-xs font-medium text-neutral-700">
                Send high-impact alerts to my work email ({user.email})
              </label>
            </div>

            <div className="pt-4 border-t border-neutral-100 flex items-center justify-end">
              <button
                type="submit"
                disabled={savingWebhook}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black bg-black px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 disabled:opacity-50 transition-all cursor-pointer"
              >
                {savingWebhook ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Notification Preferences</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </main>
    </>
  );
}
