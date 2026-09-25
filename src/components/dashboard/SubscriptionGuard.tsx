"use client";

import { useState, Suspense } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { SubscriptionPaywall } from "./SubscriptionPaywall";
import { PostCheckoutPolling } from "./PostCheckoutPolling";

interface SubscriptionGuardProps {
  isSubscribed: boolean;
  subscriptionStatus: string;
  userEmail?: string;
  children: React.ReactNode;
}

function SubscriptionGuardInner({
  isSubscribed: initialIsSubscribed,
  subscriptionStatus,
  userEmail,
  children,
}: SubscriptionGuardProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const isSettingsRoute = pathname.startsWith("/app/settings");
  const isBillingSuccess = searchParams.get("billing_success") === "true";

  const [isLocallySubscribed, setIsLocallySubscribed] = useState(false);

  // Settings and account management pages are always accessible so users can configure billing
  if (isSettingsRoute) {
    return <>{children}</>;
  }

  // If user is returning from checkout with ?billing_success=true and not yet active, render transitional polling screen
  if (isBillingSuccess && !initialIsSubscribed && !isLocallySubscribed) {
    return (
      <PostCheckoutPolling
        userEmail={userEmail}
        onConfirmed={() => {
          setIsLocallySubscribed(true);
          router.refresh();
        }}
      />
    );
  }

  // Delinquent subscription check: only users whose paid subscription failed (past_due) are locked out
  if (subscriptionStatus === "past_due") {
    return (
      <SubscriptionPaywall userEmail={userEmail} status={subscriptionStatus} />
    );
  }

  // Free tier users and active Pro subscribers have full access to the dashboard
  return <>{children}</>;
}

export function SubscriptionGuard(props: SubscriptionGuardProps) {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center p-12">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-900 border-t-transparent" />
        </div>
      }
    >
      <SubscriptionGuardInner {...props} />
    </Suspense>
  );
}
