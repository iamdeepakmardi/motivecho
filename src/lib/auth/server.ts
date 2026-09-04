import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import {
  verifySessionToken,
  SESSION_COOKIE_NAME,
  SessionUser,
  SessionPayload,
} from "./session";

export interface ServerSession {
  user: SessionUser;
  token: string;
  exp: number;
}

/**
 * Extracts and verifies the session from cookies or Authorization header.
 * Can be called in Server Components, Server Actions, or API Route Handlers.
 */
export async function getServerSession(
  req?: Request,
): Promise<ServerSession | null> {
  let token: string | undefined;

  // 1. Check Request object if provided
  if (req) {
    const authHeader = req.headers.get("authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    } else {
      const cookieHeader = req.headers.get("cookie");
      if (cookieHeader) {
        const match = cookieHeader.match(
          new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`),
        );
        if (match) {
          token = decodeURIComponent(match[1]);
        }
      }
    }
  }

  // 2. Fall back to Next.js cookies() helper if no token from request
  if (!token) {
    try {
      const cookieStore = await cookies();
      const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);
      if (sessionCookie?.value) {
        token = sessionCookie.value;
      }
    } catch {
      // In contexts where cookies() is unavailable
    }
  }

  // 3. Check headers() fallback
  if (!token) {
    try {
      const headerStore = await headers();
      const authHeader = headerStore.get("authorization");
      if (authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.substring(7).trim();
      }
    } catch {
      // In contexts where headers() is unavailable
    }
  }

  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  return {
    user: {
      id: payload.id,
      orgId: payload.orgId,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      tokenVersion: payload.tokenVersion,
    },
    token,
    exp: payload.exp,
  };
}

/**
 * Enforces authenticated session in API routes.
 * Returns the session or throws a standard 401 response error.
 */
export async function requireAuth(req?: Request): Promise<ServerSession> {
  const session = await getServerSession(req);
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}

/**
 * Checks if a user is a Platform Superadmin (operator of Competitor Radar).
 * Allows access to the cross-tenant /admin console and /api/admin/* endpoints.
 */
export function isSuperAdminUser(user: { email: string; role?: string }): boolean {
  const configuredEmails = [
    process.env.SUPERADMIN_EMAIL,
    process.env.SUPERADMIN_EMAILS,
    process.env.ADMIN_EMAILS,
  ]
    .filter(Boolean)
    .join(",");

  const superAdminEmails = (configuredEmails || "deepak@iamdeepakmardi.xyz")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (superAdminEmails.includes(user.email.toLowerCase())) {
    return true;
  }

  // In local development mode, allow role === "admin" if both SUPERADMIN_EMAILS and SUPERADMIN_EMAIL are unset
  if (
    process.env.NODE_ENV !== "production" &&
    !process.env.SUPERADMIN_EMAILS &&
    !process.env.SUPERADMIN_EMAIL &&
    user.role === "admin"
  ) {
    return true;
  }

  return false;
}

/**
 * Enforces Platform Superadmin session in admin console API routes (/api/admin/*).
 * Returns the session or throws a 403 Forbidden error.
 */
export async function requireAdmin(req?: Request): Promise<ServerSession> {
  const session = await requireAuth(req);
  if (!isSuperAdminUser(session.user)) {
    throw new Error("FORBIDDEN");
  }
  return session;
}

/**
 * Enforces Workspace Admin session in tenant-level API routes (e.g. team management).
 * Verifies the user has the 'admin' role within their own workspace or is a superadmin.
 */
export async function requireWorkspaceAdmin(
  req?: Request,
): Promise<ServerSession> {
  const session = await requireAuth(req);
  if (session.user.role !== "admin" && !isSuperAdminUser(session.user)) {
    throw new Error("FORBIDDEN");
  }
  return session;
}

/** Blocks viewer-role users from write operations. */
export async function requireWriteAccess(
  req?: Request,
): Promise<ServerSession> {
  const session = await requireAuth(req);
  if (session.user.role === "viewer") {
    throw new Error("READ_ONLY");
  }
  return session;
}
