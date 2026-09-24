"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Lock,
  Sparkles,
  Zap,
  ShieldCheck,
  ArrowRight,
  Loader2,
  CheckCircle2,
  Settings,
} from "lucide-react";
import { toast } from "sonner";

interface SubscriptionPaywallProps {
  userEmail?: string;
  status?: string;
}

export function SubscriptionPaywall({
  userEmail,
  status = "none",
}: SubscriptionPaywallProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleCheckout = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to initiate checkout");
      }

      const data = await res.json();
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        throw new Error("No checkout URL returned by billing service");
      }
    } catch (err: any) {
      console.error("[SubscriptionPaywall] Checkout error:", err);
      toast.error(
        err.message || "Could not launch checkout. Please try again.",
      );
      setIsLoading(false);
    }
  };

  const isPastDue = status === "past_due";

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 md:p-12 min-h-[calc(100vh-4rem)] bg-gradient-to-b from-neutral-50/50 via-white to-neutral-50/80">
      <div className="w-full max-w-2xl bg-white border border-neutral-200/90 rounded-2xl p-8 md:p-10 shadow-xl shadow-neutral-900/5 relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Status icon badge */}
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-900 text-white shadow-md">
            {isPastDue ? (
              <ShieldCheck className="h-6 w-6 text-amber-400" />
            ) : (
              <Lock className="h-6 w-6 text-purple-400" />
            )}
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/60 mb-1">
              <Sparkles className="h-3 w-3" />
              <span>
                {isPastDue
                  ? "Subscription Action Required"
                  : "Pro Intelligence Access"}
              </span>
            </div>
            <h2 className="text-xl md:text-2xl font-bold font-display text-neutral-900 tracking-tight">
              {isPastDue
                ? "Your Subscription Payment Is Past Due"
                : "Unlock Autonomous Competitor Radar"}
            </h2>
          </div>
        </div>

        {/* Narrative description */}
        <p className="text-neutral-600 text-sm leading-relaxed mb-6">
          {isPastDue
            ? "Your latest renewal payment did not complete. Update your payment method or reactivate your subscription to resume automated hourly crawls, visual diffing, and Gemini AI motive analysis."
            : "Motivecho operates an autonomous Cloudflare Puppeteer crawler and Gemini AI engine to decode competitor price changes, feature pivots, and messaging moves. An active Pro subscription is required to monitor domains and view intelligence."}
        </p>

        {/* Features / Fair Use Breakdown */}
        <div className="bg-neutral-50/80 border border-neutral-200/80 rounded-xl p-5 mb-8 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
            Included in Pro Intelligence ($39 / month)
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-xs text-neutral-700">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                Track up to <strong>20 competitors</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                Monitor up to <strong>10 surfaces</strong> per domain
              </span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                <strong>Hourly</strong> automated crawler checks
              </span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                <strong>Gemini 3.6</strong> strategic motive analysis
              </span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>Instant sales counter-scripts & battlecards</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>Email & Webhook (Slack/Discord) alerts</span>
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <button
            onClick={handleCheckout}
            disabled={isLoading}
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-900 hover:bg-black text-white px-6 py-3.5 text-sm font-semibold shadow-lg shadow-neutral-900/10 hover:shadow-neutral-900/20 transition-all cursor-pointer disabled:opacity-70 active:scale-[0.99]"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Opening Checkout...</span>
              </>
            ) : (
              <>
                <Zap className="h-4 w-4 text-amber-400 fill-amber-400" />
                <span>
                  {isPastDue
                    ? "Reactivate Pro ($39/mo)"
                    : "Activate Pro Subscription ($39/mo)"}
                </span>
                <ArrowRight className="h-4 w-4 ml-1" />
              </>
            )}
          </button>

          <Link
            href="/app/settings"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 px-5 py-3.5 text-sm font-semibold text-neutral-700 hover:text-neutral-900 transition-colors"
          >
            <Settings className="h-4 w-4 text-neutral-500" />
            <span>Account Settings</span>
          </Link>
        </div>

        {userEmail && (
          <p className="mt-4 text-center text-xs text-neutral-500">
            Logged in as{" "}
            <span className="font-medium text-neutral-700">{userEmail}</span>
          </p>
        )}
      </div>
    </div>
  );
}
