/**
 * Safe waitUntil helper supporting Vercel Serverless (@vercel/functions / Next.js after)
 * and Cloudflare Workers (ctx.waitUntil).
 *
 * Guarantees that:
 * 1. Background tasks are bounded by a safety timeout.
 * 2. Unhandled rejections are logged without crashing the isolate/process.
 * 3. On Vercel, @vercel/functions waitUntil or Next.js after keeps the Lambda alive.
 * 4. On Cloudflare, ctx.waitUntil registers the bounded promise.
 */
export function safeWaitUntil(
  promise: Promise<unknown>,
  taskName: string = "background-task",
  timeoutMs: number = 60000,
): void {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      console.warn(
        `[safeWaitUntil] Task "${taskName}" reached safety timeout (${timeoutMs}ms).`,
      );
      resolve();
    }, timeoutMs);
  });

  const guardedPromise = Promise.race([
    promise
      .then(() => {})
      .catch((err) => {
        console.warn(
          `[safeWaitUntil] Task "${taskName}" encountered error:`,
          err,
        );
      }),
    timeoutPromise,
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });

  // 1. Try Vercel Serverless Functions waitUntil
  try {
    const vercel = require("@vercel/functions");
    if (typeof vercel?.waitUntil === "function") {
      vercel.waitUntil(guardedPromise);
      return;
    }
  } catch {
    // @vercel/functions not active or not in request context
  }

  // 2. Try Next.js 15 after()
  try {
    const nextServer = require("next/server");
    if (typeof nextServer?.after === "function") {
      nextServer.after(async () => {
        await guardedPromise;
      });
      return;
    }
  } catch {
    // Not in Next.js request lifecycle
  }

  // 3. Try Cloudflare Workers ctx.waitUntil
  try {
    const openNextMod = "@opennextjs/cloudflare";
    const cf = eval("require")(openNextMod);
    const cfContext = cf?.getCloudflareContext?.();
    if (cfContext?.ctx?.waitUntil) {
      cfContext.ctx.waitUntil(guardedPromise);
      return;
    }
  } catch {
    // Non-Cloudflare environment
  }

  // 4. Node.js serverless / local dev fallback
  void guardedPromise.catch((err) => {
    console.warn(`[safeWaitUntil Fallback: ${taskName}] Error:`, err);
  });
}
