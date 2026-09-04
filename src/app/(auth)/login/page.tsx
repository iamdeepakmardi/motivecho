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
          : "Welcome back to Competitor Radar.",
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
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        {isAdminContext ? (
          <>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold mb-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              GOVERNANCE CONSOLE
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Admin Console</h1>
            <p className="text-muted-foreground text-sm">
              Sign in with your platform superadmin credentials
            </p>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold tracking-tight">Welcome back</h1>
            <p className="text-muted-foreground text-sm">
              Sign in to your Competitor Radar workspace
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
              className="text-xs h-9 gap-1.5"
              onClick={() => handleQuickLogin("pro")}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <User className="h-3.5 w-3.5 text-primary" />
              )}
              Demo Pro User
            </Button>
            <Button
              type="button"
              variant="outline"
              className="text-xs h-9 gap-1.5"
              onClick={() => handleQuickLogin("admin")}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              )}
              Demo Admin
            </Button>
          </div>

          <div className="relative flex items-center justify-center text-xs uppercase">
            <div className="w-full border-t border-border" />
            <span className="bg-card px-2 text-muted-foreground font-medium shrink-0">
              Or with email
            </span>
            <div className="w-full border-t border-border" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Work Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="name@company.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="text-sm font-medium text-primary hover:underline"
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
          />
        </div>

        <Button type="submit" className="w-full" disabled={loading}>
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
        <div className="text-center text-sm">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-medium text-primary hover:underline"
          >
            Sign up
          </Link>
        </div>
      ) : (
        <div className="text-center text-xs text-muted-foreground font-mono">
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
