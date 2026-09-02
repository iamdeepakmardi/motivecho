"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"loading" | "success" | "error">(() =>
    token ? "loading" : "error",
  );
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function verify() {
      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });

        const data = await res.json();
        if (cancelled) return;

        if (res.ok) {
          setStatus("success");
          toast.success("Email verified!");
          setTimeout(() => router.push("/app/overview"), 2000);
        } else {
          setStatus("error");
          toast.error(data.error || "Verification failed");
        }
      } catch {
        if (!cancelled) {
          setStatus("error");
        }
      }
    }

    void verify();

    return () => {
      cancelled = true;
    };
  }, [token, router]);

  const handleResend = async () => {
    setResending(true);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Verification email sent!");
      } else {
        toast.error(data.error || "Failed to resend");
      }
    } catch {
      toast.error("Failed to resend verification email");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="space-y-6 text-center">
      {status === "loading" && (
        <>
          <h1 className="text-2xl font-bold">Verifying your email...</h1>
          <p className="text-muted-foreground">Please wait a moment.</p>
        </>
      )}
      {status === "success" && (
        <>
          <h1 className="text-2xl font-bold text-green-600">Email verified!</h1>
          <p className="text-muted-foreground">
            Redirecting to your dashboard...
          </p>
        </>
      )}
      {status === "error" && (
        <>
          <h1 className="text-2xl font-bold">Verification failed</h1>
          <p className="text-muted-foreground">
            The link may have expired or is invalid.
          </p>
          <Button onClick={handleResend} disabled={resending}>
            {resending ? "Sending..." : "Resend verification email"}
          </Button>
        </>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center text-muted-foreground">Loading...</div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
