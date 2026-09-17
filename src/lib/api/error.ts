import { NextResponse } from "next/server";

/**
 * Sanitizes error messages for user-facing API responses.
 * In production, strips internal database queries, constraints, network errors,
 * and stack details to prevent information disclosure.
 */
export function getSafeErrorMessage(
  error: unknown,
  fallback = "An unexpected error occurred. Please try again later.",
): string {
  if (process.env.NODE_ENV !== "production") {
    return error instanceof Error ? error.message : fallback;
  }

  if (error instanceof Error) {
    const msg = error.message.toLowerCase();

    // Check for internal Postgres, network, driver, or sensitive leak keywords
    const isSensitive =
      msg.includes("select ") ||
      msg.includes("insert ") ||
      msg.includes("update ") ||
      msg.includes("delete ") ||
      msg.includes("postgres") ||
      msg.includes("econnrefused") ||
      msg.includes("password") ||
      msg.includes('relation "') ||
      msg.includes('column "') ||
      msg.includes("syntax error") ||
      msg.includes("duplicate key") ||
      msg.includes("violates") ||
      msg.includes("table ") ||
      msg.includes("database") ||
      msg.includes("pgbouncer") ||
      msg.includes("failed to fetch") ||
      msg.includes("connection");

    if (isSensitive || error.message.length > 180) {
      return fallback;
    }

    return error.message;
  }

  return fallback;
}

/**
 * Standardized 500 error responder that logs the raw error server-side
 * while returning a sanitized user-facing payload.
 */
export function internalErrorResponse(
  error: unknown,
  fallback = "An internal server error occurred.",
  status = 500,
): NextResponse {
  console.error("[API Error Handler Caught]:", error);
  const message = getSafeErrorMessage(error, fallback);
  return NextResponse.json({ success: false, error: message }, { status });
}

/**
 * Admin API error responder that preserves 401 Unauthorized / 403 Forbidden
 * while ensuring internal database/server errors are strictly sanitized as 500.
 */
export function adminErrorResponse(
  error: unknown,
  fallback = "An internal server error occurred.",
): NextResponse {
  if (error instanceof Error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }
    if (error.message === "FORBIDDEN") {
      return NextResponse.json(
        { success: false, error: "Forbidden: Superadmin access required" },
        { status: 403 },
      );
    }
  }
  return internalErrorResponse(error, fallback);
}
