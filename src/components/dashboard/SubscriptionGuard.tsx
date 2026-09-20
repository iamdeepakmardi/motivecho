"use client";

import { usePathname } from "next/navigation";
import { SubscriptionPaywall } from "./SubscriptionPaywall";

interface SubscriptionGuardProps {
  isSubscribed: boolean;
  subscriptionStatus: string;
  userEmail?: string;
  children: React.ReactNode;
}

export function SubscriptionGuard({
  isSubscribed,
  subscriptionStatus,
  userEmail,
  children,
}: SubscriptionGuardProps) {
  const pathname = usePathname();

  // Settings and account management pages are always accessible so users can configure billing
  const isSettingsRoute = pathname.startsWith("/app/settings");

  if (!isSubscribed && !isSettingsRoute) {
    return (
      <SubscriptionPaywall
        userEmail={userEmail}
        status={subscriptionStatus}
      />
    );
  }

  return <>{children}</>;
}
