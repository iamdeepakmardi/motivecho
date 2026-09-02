import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import {
  createSessionToken,
  getSessionCookieOptions,
  SessionUser,
} from "@/lib/auth/session";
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
    const { email, role, isDemo } = body;

    let userToAuth: SessionUser | null = null;

    if (isDemo) {
      const demoRole = role === "admin" ? "admin" : "user";
      const demoId = demoRole === "admin" ? "admin-demo-user" : "pro-demo-user";
      const demoEmail =
        demoRole === "admin" ? "admin@competitorradar.io" : "demo@competitorradar.io";
      const demoName = demoRole === "admin" ? "Admin User" : "Pro User";
      const orgId = demoRole === "admin" ? "admin-org" : "demo-org";

      if (db) {
        try {
          // Ensure organization exists
          await db
            .insert(schema.organizations)
            .values({
              id: orgId,
              name: demoRole === "admin" ? "Executive Workspace" : "Demo Workspace",
              tier: "pro",
            })
            .onConflictDoNothing();

          // Ensure user exists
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
      if (!email) {
        return NextResponse.json(
          { success: false, error: "Email is required" },
          { status: 400 },
        );
      }

      const normalizedEmail = email.toLowerCase().trim();

      if (db) {
        try {
          const foundUser = await db.query.users.findFirst({
            where: eq(schema.users.email, normalizedEmail),
          });

          if (foundUser) {
            userToAuth = {
              id: foundUser.id,
              orgId: foundUser.orgId || "default-org",
              email: foundUser.email,
              name: foundUser.name,
              role: (foundUser.role as "admin" | "user" | "viewer") || "user",
            };

            await db
              .update(schema.users)
              .set({ lastLoginAt: new Date() })
              .where(eq(schema.users.id, foundUser.id));
          }
        } catch (dbErr) {
          console.warn("DB user lookup notice:", dbErr);
        }
      }

      // If user not in DB yet (e.g. dev/staging fallback)
      if (!userToAuth) {
        const userId = `user-${Date.now()}`;
        const orgId = `org-${Date.now()}`;
        const name = normalizedEmail.split("@")[0] || "User";

        if (db) {
          try {
            await db.insert(schema.organizations).values({
              id: orgId,
              name: `${name}'s Workspace`,
              tier: "pro",
            });

            await db.insert(schema.users).values({
              id: userId,
              orgId,
              email: normalizedEmail,
              name,
              role: "user",
              status: "active",
              lastLoginAt: new Date(),
            });

            await db.insert(schema.userNotificationSettings).values({
              userId,
              highImpactEmail: true,
              weeklyDigestEmail: true,
              competitorAddedEmail: false,
            });
          } catch (dbErr) {
            console.warn("Fallback user creation notice:", dbErr);
          }
        }

        userToAuth = {
          id: userId,
          orgId,
          email: normalizedEmail,
          name,
          role: "user",
        };
      }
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
