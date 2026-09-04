import posthog from "posthog-js";

export { posthog };

/**
 * Safe client-side event tracking helper.
 */
export function trackEvent(
  eventName: string,
  properties?: Record<string, unknown>,
) {
  if (typeof window !== "undefined" && posthog.__loaded) {
    posthog.capture(eventName, properties);
  }
}

/**
 * Identify authenticated users in PostHog.
 */
export function identifyUser(
  userId: string,
  userProperties?: Record<string, unknown>,
) {
  if (typeof window !== "undefined" && posthog.__loaded) {
    posthog.identify(userId, userProperties);
  }
}

/**
 * Reset PostHog session identity (e.g. on logout).
 */
export function resetAnalyticsSession() {
  if (typeof window !== "undefined" && posthog.__loaded) {
    posthog.reset();
  }
}
