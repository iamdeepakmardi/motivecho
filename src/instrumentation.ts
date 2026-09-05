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
  // Capture unhandled runtime exceptions in Sentry via lightweight HTTP or log
  const sentryDsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (sentryDsn) {
    try {
      // Lightweight server error reporting to Sentry without heavy Node SDK
      const url = new URL(sentryDsn);
      const key = url.username;
      const projectId = url.pathname.replace(/^\//, "");
      const host = url.host;
      if (key && projectId && host) {
        fetch(`https://${host}/api/${projectId}/store/`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=custom-fetch/1.0, sentry_key=${key}`,
          },
          signal: AbortSignal.timeout(3000),
          body: JSON.stringify({
            exception: {
              values: [
                {
                  type: err.name || "Error",
                  value: err.message,
                  stacktrace: {
                    frames: [],
                  },
                },
              ],
            },
            tags: {
              route: request.path,
              method: request.method,
              routeType: context.routeType,
            },
            level: "error",
          }),
        }).catch(() => {});
      }
    } catch {
      // Ignore background reporting errors
    }
  }

  console.error(
    `[Telemetry Server Error] ${request.method} ${request.path} (${context.routeType}):`,
    err.message || err,
    { digest: err.digest, path: request.path },
  );
}


