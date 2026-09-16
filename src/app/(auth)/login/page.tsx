"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppStore } from "@/lib/mock-data/store";
import { toast } from "sonner";
import { Loader2, ShieldCheck, User } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get("redirect") || "/app/overview";

  const isAdminContext =
    searchParams.get("admin") === "true" ||
    redirectPath.includes("/admin") ||
    redirectPath.includes("admin.") ||
    (typeof window !== "undefined" &&
      (window.location.hostname.startsWith("admin.") ||
        window.location.hostname.startsWith("admin-")));

  const { login, syncFromBackend } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const navigateToDestination = (destination: string) => {
    if (
      destination.startsWith("http://") ||
      destination.startsWith("https://")
    ) {
      window.location.href = destination;
    } else {
      router.push(destination);
      router.refresh();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        if (data.code === "EMAIL_NOT_VERIFIED") {
          toast.error("Email not verified", {
            description: "Please verify your email before logging in.",
            action: {
              label: "Resend Link",
              onClick: () => handleResendVerification(email),
            },
            duration: 8000,
          });
        } else {
          toast.error("Sign in failed", {
            description:
              data.error || "Please check your credentials and try again.",
          });
        }
        setLoading(false);
        return;
      }

      login();
      await syncFromBackend();
      toast.success("Signed in successfully", {
        description: data.isSuperAdmin
          ? "Welcome to Motivecho Platform Governance Console."
          : "Welcome back to Motivecho.",
      });

      // If logging into admin context or user is superadmin and redirect was generic /app/overview
      let targetPath = redirectPath;
      if (data.isSuperAdmin && (redirectPath === "/app/overview" || isAdminContext)) {
        targetPath = "/admin/vault";
      } else if (data.defaultRedirect && redirectPath === "/app/overview") {
        targetPath = data.defaultRedirect;
      }

      navigateToDestination(targetPath);
    } catch {
      toast.error("Network error. Please try again.");
      setLoading(false);
    }
  };

  const handleResendVerification = async (targetEmail: string) => {
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const resData = await res.json();
      if (resData.success) {
        toast.success("Verification email sent!", {
          description: "Please check your inbox to activate your account.",
        });
      } else {
        toast.error("Failed to resend", { description: resData.error });
      }
    } catch {
      toast.error("Network error resending verification email.");
    }
  };

  const handleQuickLogin = async (role: "admin" | "pro") => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isDemo: true, role }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        toast.error("Demo login failed", { description: data.error });
        setLoading(false);
        return;
      }

      login();
      await syncFromBackend();
      toast.success(`Logged in as ${role === "admin" ? "Admin" : "Pro User"}`);

      const targetPath =
        data.isSuperAdmin && redirectPath === "/app/overview"
          ? "/admin/vault"
          : redirectPath;

      navigateToDestination(targetPath);
    } catch {
      toast.error("Network error during demo login");
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800 space-y-6">
      <div className="space-y-1.5 text-center">
        {isAdminContext ? (
          <>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-800 border border-neutral-200 text-xs font-mono font-medium mb-1 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              GOVERNANCE CONSOLE
            </div>
            <h1 className="font-display text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
              Admin Console
            </h1>
            <p className="text-neutral-500 text-xs">
              Sign in with your platform superadmin credentials
            </p>
          </>
        ) : (
          <>
            <h1 className="font-display text-2xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
              Welcome back
            </h1>
            <p className="text-neutral-500 text-xs">
              Sign in to your Motivecho workspace
            </p>
          </>
        )}
      </div>

      {!isAdminContext && process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true" && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              className="text-xs h-9 gap-1.5 rounded-lg border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-200"
              onClick={() => handleQuickLogin("pro")}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <User className="h-3.5 w-3.5 text-neutral-700 dark:text-neutral-300" />
              )}
              Demo Pro User
            </Button>
            <Button
              type="button"
              variant="outline"
              className="text-xs h-9 gap-1.5 rounded-lg border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-200"
              onClick={() => handleQuickLogin("admin")}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              )}
              Demo Admin
            </Button>
          </div>

          <div className="relative flex items-center justify-center text-[11px] uppercase tracking-wider font-mono">
            <div className="w-full border-t border-neutral-200/80 dark:border-neutral-800" />
            <span className="bg-white dark:bg-neutral-900 px-3 text-neutral-400 shrink-0">
              Or with email
            </span>
            <div className="w-full border-t border-neutral-200/80 dark:border-neutral-800" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Work Email
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="name@company.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
            className="rounded-lg border-neutral-200 dark:border-neutral-800 text-sm h-10"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Password
            </Label>
            <Link
              href="/forgot-password"
              className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            className="rounded-lg border-neutral-200 dark:border-neutral-800 text-sm h-10"
          />
        </div>

        <Button
          type="submit"
          className="w-full h-10 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 text-xs font-medium dark:hover:ring-neutral-800 transition-all"
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            "Sign In"
          )}
        </Button>
      </form>

      {!isAdminContext ? (
        <div className="text-center text-xs text-neutral-500 pt-1">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-medium text-neutral-900 dark:text-neutral-100 hover:underline"
          >
            Sign up
          </Link>
        </div>
      ) : (
        <div className="text-center text-[11px] text-neutral-400 font-mono pt-1">
          Motivecho Platform Governance • Authorized Personnel Only
        </div>
      )}
    </div>
  );
}

export default function Login() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[300px]">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
