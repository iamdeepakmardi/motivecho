import * as Sentry from "@sentry/nextjs";

// Export router transition instrumentation for Sentry
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;

// Initialize client-side Sentry (Next.js 15 App Router & Turbopack standard)
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.2 : 1.0,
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
