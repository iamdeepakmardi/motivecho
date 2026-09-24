"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Settings,
  Mail,
} from "lucide-react";
import { toast } from "sonner";

interface PostCheckoutPollingProps {
  userEmail?: string;
  onConfirmed: () => void;
}

const MAX_POLL_ATTEMPTS = 16;
const POLL_INTERVAL_MS = 1500;

export function PostCheckoutPolling({
  userEmail,
  onConfirmed,
}: PostCheckoutPollingProps) {
  const [attempt, setAttempt] = useState(1);
  const [state, setState] = useState<"polling" | "confirmed" | "timeout">(
    "polling",
  );

  const checkStatus = useCallback(
    async (currentAttempt: number) => {
      try {
        const res = await fetch("/api/billing/status", { cache: "no-store" });
        if (!res.ok) throw new Error("Status check failed");
        const data = await res.json();

        if (data.isSubscribed) {
          setState("confirmed");
          toast.success(
            "Pro subscription confirmed! Loading your workspace...",
            {
              icon: <Sparkles className="h-4 w-4 text-purple-600" />,
            },
          );
          setTimeout(() => {
            onConfirmed();
          }, 1200);
          return;
        }

        if (currentAttempt >= MAX_POLL_ATTEMPTS) {
          setState("timeout");
          return;
        }

        setAttempt(currentAttempt + 1);
      } catch {
        if (currentAttempt >= MAX_POLL_ATTEMPTS) {
          setState("timeout");
        } else {
          setAttempt(currentAttempt + 1);
        }
      }
    },
    [onConfirmed],
  );

  useEffect(() => {
    if (state !== "polling") return;

    const timer = setTimeout(() => {
      checkStatus(attempt);
    }, POLL_INTERVAL_MS);

    return () => clearTimeout(timer);
  }, [attempt, state, checkStatus]);

  const handleRetry = () => {
    setState("polling");
    setAttempt(1);
    checkStatus(1);
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 md:p-12 min-h-[calc(100vh-4rem)] bg-gradient-to-b from-neutral-50/50 via-white to-neutral-50/80">
      <div className="w-full max-w-lg bg-white border border-neutral-200/90 rounded-2xl p-8 md:p-10 shadow-xl shadow-neutral-900/5 relative overflow-hidden text-center space-y-6">
        {/* Subtle decorative glow */}
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Status Icon */}
        <div className="flex justify-center">
          {state === "confirmed" ? (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 shadow-sm animate-in zoom-in-75 duration-300">
              <CheckCircle2 className="h-8 w-8" />
            </div>
          ) : state === "timeout" ? (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 shadow-sm">
              <AlertCircle className="h-8 w-8" />
            </div>
          ) : (
            <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-neutral-900 text-white shadow-md">
              <Loader2 className="h-8 w-8 text-purple-400 animate-spin" />
              <div className="absolute -inset-1 rounded-2xl bg-purple-500/20 animate-pulse pointer-events-none" />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/60">
            <Sparkles className="h-3 w-3" />
            <span>
              {state === "confirmed"
                ? "Payment Verified"
                : state === "timeout"
                  ? "Webhook Propagation Delayed"
                  : "Finalizing Subscription"}
            </span>
          </div>

          <h2 className="text-xl md:text-2xl font-bold font-display text-neutral-900 tracking-tight">
            {state === "confirmed"
              ? "Pro Intelligence Activated!"
              : state === "timeout"
                ? "Confirmation Taking Longer Than Expected"
                : "Confirming Your Pro Subscription..."}
          </h2>

          <p className="text-neutral-600 text-sm leading-relaxed max-w-sm mx-auto">
            {state === "confirmed"
              ? "Your payment is verified. Loading your competitor radar and launching autonomous monitoring..."
              : state === "timeout"
                ? "Dodo Payments has processed your checkout, but webhook confirmation is still propagating across edge networks. If you were charged, your account will activate shortly."
                : "Payment received. We're syncing with Dodo Payments to provision your Cloudflare crawler and unlock full intelligence access."}
          </p>
        </div>

        {/* Progress or Actions */}
        {state === "polling" && (
          <div className="bg-neutral-50/80 border border-neutral-200/80 rounded-xl p-4 text-xs text-neutral-600 flex items-center justify-center gap-3">
            <Loader2 className="h-4 w-4 animate-spin text-neutral-400" />
            <span>
              Verifying webhook confirmation... (attempt {attempt} of{" "}
              {MAX_POLL_ATTEMPTS})
            </span>
          </div>
        )}

        {state === "timeout" && (
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={handleRetry}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-900 hover:bg-black text-white px-5 py-3 text-xs font-semibold shadow-md transition-all active:scale-[0.99] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Check Again</span>
              </button>

              <Link
                href="/app/settings"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 px-5 py-3 text-xs font-semibold text-neutral-700 hover:text-neutral-900 transition-colors"
              >
                <Settings className="h-3.5 w-3.5 text-neutral-500" />
                <span>Account Settings</span>
              </Link>
            </div>

            <div className="pt-2">
              <a
                href="mailto:support@motivecho.com"
                className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-800 transition-colors"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Need help? Contact support@motivecho.com</span>
              </a>
            </div>
          </div>
        )}

        {userEmail && (
          <p className="text-xs text-neutral-400">
            Account:{" "}
            <span className="text-neutral-600 font-medium">{userEmail}</span>
          </p>
        )}
      </div>
    </div>
  );
}
