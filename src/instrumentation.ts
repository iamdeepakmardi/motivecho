export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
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
  // Capture unhandled runtime exceptions for observability (Sentry / Axiom / Datadog)
  console.error(
    `[Telemetry Server Error] ${request.method} ${request.path} (${context.routeType}):`,
    err.message || err,
    { digest: err.digest, path: request.path },
  );
}
