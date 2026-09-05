/**
 * Safe Cloudflare Workers waitUntil helper.
 *
 * Cloudflare Workers strictly limits ctx.waitUntil() execution to 30 seconds after
 * the HTTP response completes. If any promise has not settled by 30 seconds,
 * the Cloudflare runtime forcibly terminates the isolate and logs:
 * "warn: waitUntil() tasks did not complete within the allowed time after invocation end and have been cancelled."
 *
 * This utility guarantees that:
 * 1. Background tasks are bounded by a safety timeout (default 20 seconds).
 * 2. The promise registered with Cloudflare ALWAYS settles before the 30s threshold.
 * 3. Any uncaught rejections are swallowed and logged without crashing the isolate.
 */
export function safeWaitUntil(
  promise: Promise<unknown>,
  taskName: string = "background-task",
  timeoutMs: number = 20000,
): void {
  try {
    const openNextMod = "@opennextjs/cloudflare";
    const cf = eval("require")(openNextMod);
    const cfContext = cf?.getCloudflareContext?.();

    if (!cfContext?.ctx?.waitUntil) {
      // In local development or Node serverless runtime
      void promise.catch((err) => {
        console.warn(`[Background Task: ${taskName}] Handled error:`, err);
      });
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const timeoutPromise = new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        console.warn(
          `[Cloudflare safeWaitUntil] Task "${taskName}" settled via safety timeout (${timeoutMs}ms) to prevent Cloudflare 30s isolate cancellation.`,
        );
        resolve();
      }, timeoutMs);
    });

    const guardedPromise = Promise.race([
      promise
        .then(() => {})
        .catch((err) => {
          console.warn(
            `[Cloudflare safeWaitUntil] Task "${taskName}" encountered error:`,
            err,
          );
        }),
      timeoutPromise,
    ]).finally(() => {
      if (timer) clearTimeout(timer);
    });

    cf.ctx.waitUntil(guardedPromise);
  } catch (err) {
    // Non-Cloudflare environment fallback
    void promise.catch(() => {});
  }
}
