import { NextResponse } from "next/server";

export function unauthorizedResponse() {
  return NextResponse.json(
    { success: false, error: "Unauthorized" },
    { status: 401 },
  );
}

export function forbiddenResponse(message = "Forbidden") {
  return NextResponse.json(
    { success: false, error: message },
    { status: 403 },
  );
}

export function notFoundResponse(resource = "Resource") {
  return NextResponse.json(
    { success: false, error: `${resource} not found` },
    { status: 404 },
  );
}

export function handleAuthError(error: unknown) {
  if (error instanceof Error) {
    if (error.message === "UNAUTHORIZED") return unauthorizedResponse();
    if (error.message === "FORBIDDEN") return forbiddenResponse();
    if (error.message === "READ_ONLY") {
      return forbiddenResponse("Your account has read-only access");
    }
    if (error.message === "EMAIL_NOT_VERIFIED") {
      return NextResponse.json(
        { success: false, error: "Please verify your email before continuing", code: "EMAIL_NOT_VERIFIED" },
        { status: 403 },
      );
    }
  }
  return null;
}
