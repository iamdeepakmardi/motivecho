import { describe, it, expect, vi, afterEach } from "vitest";
import {
  getSafeErrorMessage,
  internalErrorResponse,
  adminErrorResponse,
} from "./error";

describe("API Error Sanitization", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns raw error message in development mode", () => {
    vi.stubEnv("NODE_ENV", "development");
    const err = new Error("select * from secrets where leaked = true");
    expect(getSafeErrorMessage(err)).toBe(
      "select * from secrets where leaked = true",
    );
  });

  it("sanitizes postgres query and internal keywords in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const err = new Error(
      'select * from "users" where "email" = \'test@example.com\' failed',
    );
    expect(getSafeErrorMessage(err)).toBe(
      "An unexpected error occurred. Please try again later.",
    );
  });

  it("sanitizes connection and network errors in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const err = new Error("connect ECONNREFUSED 127.0.0.1:5432");
    expect(getSafeErrorMessage(err)).toBe(
      "An unexpected error occurred. Please try again later.",
    );
  });

  it("preserves safe, concise user-facing error messages in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const err = new Error("Competitor domain cannot be verified");
    expect(getSafeErrorMessage(err)).toBe(
      "Competitor domain cannot be verified",
    );
  });

  it("internalErrorResponse builds standard 500 JSON response", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const res = internalErrorResponse(
      new Error("syntax error at or near 'SELECT'"),
      "Internal failure",
    );
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json).toEqual({
      success: false,
      error: "Internal failure",
    });
  });

  it("adminErrorResponse returns 401 for UNAUTHORIZED", async () => {
    const res = adminErrorResponse(new Error("UNAUTHORIZED"), "Admin fallback");
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toEqual({ success: false, error: "Unauthorized" });
  });

  it("adminErrorResponse returns 403 for FORBIDDEN", async () => {
    const res = adminErrorResponse(new Error("FORBIDDEN"), "Admin fallback");
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json).toEqual({
      success: false,
      error: "Forbidden: Superadmin access required",
    });
  });

  it("adminErrorResponse sanitizes internal errors to 500", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const res = adminErrorResponse(
      new Error("connection pool timeout"),
      "Failed to load admin domains",
    );
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json).toEqual({
      success: false,
      error: "Failed to load admin domains",
    });
  });
});
