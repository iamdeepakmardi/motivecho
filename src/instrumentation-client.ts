import posthog from "posthog-js";
import * as Sentry from "@sentry/nextjs";

// Export router transition instrumentation for Sentry
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;

// Initialize client-side Sentry (Next.js 15 App Router & Turbopack standard)
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 1.0,
  debug: false,
  replaysOnErrorSampleRate: 1.0,
  replaysSessionSampleRate: 0.1,
  integrations: [
    Sentry.replayIntegration({
      maskAllText: true,
      blockAllMedia: true,
    }),
  ],
});

// Initialize PostHog analytics
const posthogToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

if (posthogToken) {
  posthog.init(posthogToken, {
    api_host: posthogHost,
    defaults: "2026-05-30",
  });
}
