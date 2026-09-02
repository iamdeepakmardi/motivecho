"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppStore } from "@/lib/mock-data/store";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, ShieldCheck, User } from "lucide-react";

export default function Login() {
  const router = useRouter();
  const { login } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("demo@example.com");
  const [password, setPassword] = useState("password123");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    login();
    toast.success("Signed in successfully", {
      description: `Welcome back to Competitor Radar.`,
    });
    router.push("/app/overview");
  };

  const handleQuickLogin = (role: "admin" | "pro") => {
    setLoading(true);
    login();
    toast.success(`Logged in as ${role === "admin" ? "Admin" : "Pro User"}`);
    router.push("/app/overview");
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-3xl font-bold tracking-tight">Welcome back</h1>
        <p className="text-muted-foreground text-sm">
          Sign in to your Competitor Radar workspace
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          className="text-xs h-9 gap-1.5"
          onClick={() => handleQuickLogin("pro")}
          disabled={loading}
        >
          <User className="h-3.5 w-3.5 text-primary" />
          Demo Pro User
        </Button>
        <Button
          type="button"
          variant="outline"
          className="text-xs h-9 gap-1.5"
          onClick={() => handleQuickLogin("admin")}
          disabled={loading}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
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
          />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            "Sign In to Workspace"
          )}
        </Button>
      </form>

      <div className="text-center text-sm">
        Don&apos;t have an account?{" "}
        <Link
          href="/signup"
          className="font-medium text-primary hover:underline"
        >
          Create one free
        </Link>
      </div>
    </div>
  );
}
