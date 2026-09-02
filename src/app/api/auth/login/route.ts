import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import {
  createSessionToken,
  getSessionCookieOptions,
  SessionUser,
} from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { enforceRateLimit } from "@/lib/security/rate-limiter";

export async function POST(request: Request) {
  try {
    // Rate limit: 15 login attempts per minute per IP
    const rl = enforceRateLimit(request, {
      limit: 15,
      windowMs: 60 * 1000,
      keyPrefix: "auth_login",
    });

    if (rl.limited && rl.response) {
      return rl.response;
    }

    const body = await request.json().catch(() => ({}));
    const { email, password, role, isDemo } = body;

    let userToAuth: SessionUser | null = null;

    // Demo quick login only permitted in non-production environments
    if (isDemo && process.env.NODE_ENV !== "production") {
      const demoRole = role === "admin" ? "admin" : "user";
      const demoId = demoRole === "admin" ? "admin-demo-user" : "pro-demo-user";
      const demoEmail =
        demoRole === "admin" ? "admin@competitorradar.io" : "demo@competitorradar.io";
      const demoName = demoRole === "admin" ? "Admin User" : "Pro User";
      const orgId = demoRole === "admin" ? "admin-org" : "demo-org";

      if (db) {
        try {
          await db
            .insert(schema.organizations)
            .values({
              id: orgId,
              name: demoRole === "admin" ? "Executive Workspace" : "Demo Workspace",
              tier: "pro",
            })
            .onConflictDoNothing();

          await db
            .insert(schema.users)
            .values({
              id: demoId,
              orgId,
              email: demoEmail,
              name: demoName,
              role: demoRole,
              status: "active",
              lastLoginAt: new Date(),
            })
            .onConflictDoNothing();
        } catch (dbErr) {
          console.warn("Demo user sync notice:", dbErr);
        }
      }

      userToAuth = {
        id: demoId,
        orgId,
        email: demoEmail,
        name: demoName,
        role: demoRole,
      };
    } else {
      if (!email || !password) {
        return NextResponse.json(
          { success: false, error: "Email and password are required" },
          { status: 400 },
        );
      }

      const normalizedEmail = email.toLowerCase().trim();

      if (db) {
        const foundUser = await db.query.users.findFirst({
          where: eq(schema.users.email, normalizedEmail),
        });

        if (!foundUser) {
          return NextResponse.json(
            { success: false, error: "Invalid email or password" },
            { status: 401 },
          );
        }

        if (foundUser.status === "suspended") {
          return NextResponse.json(
            { success: false, error: "This account has been suspended. Please contact support." },
            { status: 403 },
          );
        }

        // Verify password hash
        const isMatch = foundUser.passwordHash
          ? await verifyPassword(password, foundUser.passwordHash)
          : false;

        if (!isMatch) {
          return NextResponse.json(
            { success: false, error: "Invalid email or password" },
            { status: 401 },
          );
        }

        if (!foundUser.emailVerified && process.env.NODE_ENV === "production") {
          return NextResponse.json(
            {
              success: false,
              error: "Please verify your email before logging in",
              code: "EMAIL_NOT_VERIFIED",
            },
            { status: 403 },
          );
        }

        userToAuth = {
          id: foundUser.id,
          orgId: foundUser.orgId || `org-${foundUser.id}`,
          email: foundUser.email,
          name: foundUser.name,
          role: (foundUser.role as "admin" | "user" | "viewer") || "user",
        };

        try {
          await db
            .update(schema.users)
            .set({ lastLoginAt: new Date() })
            .where(eq(schema.users.id, foundUser.id));
        } catch (updateErr) {
          console.warn("Update lastLoginAt notice:", updateErr);
        }
      } else {
        // Fallback for isolated development mock mode without database
        if (process.env.NODE_ENV !== "production") {
          userToAuth = {
            id: `user-${Date.now()}`,
            orgId: `org-${Date.now()}`,
            email: normalizedEmail,
            name: normalizedEmail.split("@")[0] || "User",
            role: normalizedEmail.includes("admin") ? "admin" : "user",
          };
        } else {
          return NextResponse.json(
            { success: false, error: "Database connection unavailable" },
            { status: 503 },
          );
        }
      }
    }

    if (!userToAuth) {
      return NextResponse.json(
        { success: false, error: "Invalid email or password" },
        { status: 401 },
      );
    }

    // Generate signed session token
    const sessionToken = await createSessionToken(userToAuth);
    const cookieOptions = getSessionCookieOptions();

    const response = NextResponse.json({
      success: true,
      user: userToAuth,
      message: "Authenticated successfully",
    });

    response.cookies.set({
      ...cookieOptions,
      value: sessionToken,
    });

    return response;
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Authentication failed";
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
