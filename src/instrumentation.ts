import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");

    // Validate critical environment secrets on startup
    const requiredInProd = ["SESSION_SECRET", "DATABASE_URL"];

    if (process.env.NODE_ENV === "production") {
      const missing = requiredInProd.filter((key) => !process.env[key]);
      if (missing.length > 0) {
        console.warn(
          `[CRITICAL STARTUP WARNING] Missing production environment variables: ${missing.join(", ")}`,
        );
      }
    }

    console.log(
      "[Instrumentation] Competitor Radar runtime registered successfully.",
    );
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export async function onRequestError(
  err: { digest?: string } & Error,
  request: {
    path: string;
    method: string;
    headers: Record<string, string>;
  },
  context: {
    routerKind: "Pages Router" | "App Router";
    routePath: string;
    routeType: "render" | "route" | "action" | "middleware";
    revalidateReason?: "on-demand" | "stale" | undefined;
  },
) {
  // Capture unhandled runtime exceptions in Sentry and log to console
  await Sentry.captureRequestError(err, request, context);

  console.error(
    `[Telemetry Server Error] ${request.method} ${request.path} (${context.routeType}):`,
    err.message || err,
    { digest: err.digest, path: request.path },
  );
}

