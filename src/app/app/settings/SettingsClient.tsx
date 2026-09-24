"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/dashboard/AppHeader";
import { createClient } from "@/lib/supabase/client";
import { GoogleIcon } from "@/components/icons/GoogleIcon";
import {
  Bell,
  CreditCard,
  Check,
  ArrowRight,
  Loader2,
  Send,
  Sparkles,
  KeyRound,
  Eye,
  EyeOff,
  ShieldAlert,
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
    dodoCustomerId?: string | null;
    currentPeriodEnd: Date | null;
    webhookUrl: string | null;
    emailAlertsEnabled: boolean;
  };
  authInfo?: {
    providers: string[];
    hasPassword: boolean;
    isGoogleUser: boolean;
  };
}

export function SettingsClient({ user, authInfo }: SettingsProps) {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get("billing_success") === "true") {
      const pending = localStorage.getItem("pending_radar_enrollment");
      if (pending) {
        router.replace("/app/overview?billing_success=true");
      }
    }
  }, [router]);

  const [webhookUrl, setWebhookUrl] = useState(user.webhookUrl || "");
  const [emailAlerts, setEmailAlerts] = useState(user.emailAlertsEnabled);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [billingLoading, setBillingLoading] = useState(false);

  // Password & Authentication Management
  const [hasPasswordAuth, setHasPasswordAuth] = useState(
    authInfo?.hasPassword ?? false,
  );
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const handleSetOrUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setSavingPassword(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(
        hasPasswordAuth
          ? "Password updated successfully!"
          : "Password created successfully! You can now log in using your email and password.",
      );
      setHasPasswordAuth(true);
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toast.error(err.message || "Failed to update password");
    } finally {
      setSavingPassword(false);
    }
  };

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
      const hasActiveSub =
        user.subscriptionStatus === "active" && Boolean(user.dodoCustomerId);

      if (hasActiveSub) {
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
              <span className="text-neutral-400 block text-[11px]">
                Email Address
              </span>
              <span className="font-semibold text-neutral-900">
                {user.email}
              </span>
            </div>
            <div>
              <span className="text-neutral-400 block text-[11px]">
                User ID
              </span>
              <span className="font-mono text-neutral-600">{user.id}</span>
            </div>
          </div>
        </div>

        {/* Security & Authentication / Password Settings */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-2xs space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white">
                <KeyRound className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-neutral-900">
                  Security & Authentication
                </h3>
                <p className="text-xs text-neutral-500">
                  Manage your sign-in credentials and password.
                </p>
              </div>
            </div>
          </div>

          {/* Connected Methods Badges */}
          <div className="flex flex-wrap items-center gap-2">
            {authInfo?.isGoogleUser && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-800 text-xs font-medium">
                <GoogleIcon className="h-3.5 w-3.5" />
                <span>Google Account Linked</span>
              </div>
            )}
            {hasPasswordAuth ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Password Authentication Active</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-medium">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                <span>No Password Set (Google OAuth Only)</span>
              </div>
            )}
          </div>

          {/* Explanation Banner */}
          <div className="rounded-xl border border-neutral-100 bg-neutral-50/70 p-4 text-xs text-neutral-600 leading-relaxed">
            {!hasPasswordAuth ? (
              <p>
                You currently sign in using Google. You can set an account
                password below to also enable logging in with your work email (
                <strong className="text-neutral-900">{user.email}</strong>) and
                password.
              </p>
            ) : (
              <p>
                You have password authentication configured. You can update your
                password below. If you also use Google Sign-in, both methods
                will continue to work seamlessly.
              </p>
            )}
          </div>

          {/* Set / Change Password Form */}
          <form
            onSubmit={handleSetOrUpdatePassword}
            className="space-y-4 max-w-md"
          >
            <div>
              <label
                htmlFor="newPassword"
                className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5"
              >
                {hasPasswordAuth
                  ? "New Password"
                  : "Create Password (min 6 characters)"}
              </label>
              <div className="relative">
                <input
                  id="newPassword"
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={6}
                  className="w-full rounded-lg border border-neutral-200 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-4 focus:ring-neutral-100 transition-all pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5"
              >
                Confirm New Password
              </label>
              <input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={6}
                className="w-full rounded-lg border border-neutral-200 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-4 focus:ring-neutral-100 transition-all"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black bg-black px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 disabled:opacity-50 transition-all cursor-pointer"
              >
                {savingPassword ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>
                      {hasPasswordAuth
                        ? "Updating Password..."
                        : "Setting Password..."}
                    </span>
                  </>
                ) : (
                  <span>
                    {hasPasswordAuth
                      ? "Update Password"
                      : "Set Account Password"}
                  </span>
                )}
              </button>
            </div>
          </form>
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
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider bg-purple-100 text-purple-700 border border-purple-200">
                Pro Intelligence
              </span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                  user.subscriptionStatus === "active" && user.dodoCustomerId
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {user.subscriptionStatus === "active" && user.dodoCustomerId
                  ? "Active"
                  : "Subscription Inactive"}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-neutral-100 bg-neutral-50/70 p-5 space-y-3">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="font-display font-bold text-lg text-neutral-900">
                  $39 / month
                </p>
                <p className="text-xs text-neutral-600 mt-0.5">
                  Up to 20 competitors, 10 active surfaces per competitor, and
                  hourly automated crawls.
                </p>
              </div>
              {user.currentPeriodEnd &&
                user.subscriptionStatus === "active" && (
                  <span className="text-[11px] text-neutral-500 font-mono">
                    Renews: {formatDate(user.currentPeriodEnd)}
                  </span>
                )}
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-neutral-700 pt-3 border-t border-neutral-200/60">
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>20 competitors max</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>10 active surfaces per competitor</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Hourly automated crawl schedule</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>AI Decoded Motives & Sales Counter-scripts</span>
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
                  <span>Connecting to Billing...</span>
                </>
              ) : user.subscriptionStatus === "active" &&
                user.dodoCustomerId ? (
                <>
                  <span>Manage Billing & Invoices</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  <span>Subscribe to Pro ($39/mo)</span>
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
                Receive real-time alerts when competitors update pricing or
                messaging.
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
                When high-impact changes are detected, Motivecho dispatches
                structured cards with threat scores and sales counter-scripts.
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
              <label
                htmlFor="emailAlerts"
                className="text-xs font-medium text-neutral-700"
              >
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
