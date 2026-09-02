/**
 * Structured Telemetry & Logger Utility for Competitor Radar
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

interface LogContext {
  service?: string;
  competitorId?: string;
  pageId?: string;
  url?: string;
  durationMs?: number;
  statusCode?: number;
  userId?: string;
  orgId?: string;
  [key: string]: unknown;
}

class Logger {
  private isDev = process.env.NODE_ENV !== "production";

  private formatMessage(
    level: LogLevel,
    message: string,
    context?: LogContext,
  ): string {
    const timestamp = new Date().toISOString();
    if (this.isDev) {
      const ctxString = context ? ` ${JSON.stringify(context)}` : "";
      return `[${timestamp}] [${level.toUpperCase()}] ${message}${ctxString}`;
    }
    return JSON.stringify({
      timestamp,
      level,
      message,
      ...context,
    });
  }

  debug(message: string, context?: LogContext): void {
    if (this.isDev) {
      console.debug(this.formatMessage("debug", message, context));
    }
  }

  info(message: string, context?: LogContext): void {
    console.log(this.formatMessage("info", message, context));
  }

  warn(message: string, context?: LogContext): void {
    console.warn(this.formatMessage("warn", message, context));
  }

  error(message: string, error?: unknown, context?: LogContext): void {
    const errMessage = error instanceof Error ? error.message : String(error || "");
    const stack = error instanceof Error ? error.stack : undefined;
    console.error(
      this.formatMessage("error", message, {
        ...context,
        errorMessage: errMessage,
        stack: this.isDev ? stack : undefined,
      }),
    );
  }

  /**
   * Helper to measure execution time of async operations
   */
  async time<T>(
    label: string,
    fn: () => Promise<T>,
    context?: LogContext,
  ): Promise<{ result: T; durationMs: number }> {
    const start = performance.now();
    try {
      const result = await fn();
      const durationMs = Math.round(performance.now() - start);
      this.info(`${label} completed in ${durationMs}ms`, {
        ...context,
        durationMs,
      });
      return { result, durationMs };
    } catch (err) {
      const durationMs = Math.round(performance.now() - start);
      this.error(`${label} failed after ${durationMs}ms`, err, {
        ...context,
        durationMs,
      });
      throw err;
    }
  }
}

export const logger = new Logger();
