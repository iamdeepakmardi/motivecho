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
import { isSuperAdminUser } from "@/lib/auth/server";
import { MemoryCache } from "@/lib/cache/memory-cache";
import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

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
        demoRole === "admin" ? "admin@motivecho.com" : "demo@motivecho.com";
      const demoName = demoRole === "admin" ? "Admin User" : "Pro User";
      const orgId = demoRole === "admin" ? "admin-org" : "demo-org";

      if (db) {
        try {
          await db
            .insert(schema.organizations)
            .values({
              id: orgId,
              name:
                demoRole === "admin" ? "Executive Workspace" : "Demo Workspace",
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

      // Platform Superadmin Secret Authentication Check
      const configuredSuperAdminEmail = (process.env.SUPERADMIN_EMAIL || "")
        .trim()
        .toLowerCase();
      const configuredSuperAdminPassword = process.env.SUPERADMIN_PASSWORD;
      let isSecretSuperAdmin = false;

      if (
        configuredSuperAdminEmail &&
        normalizedEmail === configuredSuperAdminEmail
      ) {
        if (
          configuredSuperAdminPassword &&
          password === configuredSuperAdminPassword
        ) {
          isSecretSuperAdmin = true;
        } else if (process.env.SUPERADMIN_PASSWORD_HASH) {
          isSecretSuperAdmin = await verifyPassword(
            password,
            process.env.SUPERADMIN_PASSWORD_HASH,
          );
        }
      }

      if (isSecretSuperAdmin) {
        const superAdminId = "user-superadmin-root";
        const superAdminOrgId = "platform-superadmin-org";

        if (db) {
          try {
            await db
              .insert(schema.organizations)
              .values({
                id: superAdminOrgId,
                name: "Platform Governance",
                tier: "enterprise",
                onboardingCompleted: true,
              })
              .onConflictDoUpdate({
                target: schema.organizations.id,
                set: {
                  onboardingCompleted: true,
                },
              });

            await db
              .insert(schema.users)
              .values({
                id: superAdminId,
                orgId: superAdminOrgId,
                email: normalizedEmail,
                name: "Platform Superadmin",
                role: "admin",
                status: "active",
                emailVerified: true,
                lastLoginAt: new Date(),
              })
              .onConflictDoUpdate({
                target: schema.users.email,
                set: {
                  role: "admin",
                  status: "active",
                  lastLoginAt: new Date(),
                },
              });
          } catch (dbErr) {
            console.warn("[Login] Superadmin DB sync notice:", dbErr);
          }
        }

        const supabase = (
          await import("@/lib/supabase/admin")
        ).getSupabaseAdmin();
        if (supabase) {
          try {
            await supabase.from("organizations").upsert(
              {
                id: superAdminOrgId,
                name: "Platform Governance",
                tier: "enterprise",
                onboarding_completed: true,
                status: "active",
              },
              { onConflict: "id" },
            );
          } catch (sbErr) {
            console.warn("[Login] Superadmin Supabase sync notice:", sbErr);
          }
        }

        MemoryCache.invalidateTag(`user:${superAdminId}`);
        MemoryCache.invalidateKey(`auth_me:${superAdminId}`);
        MemoryCache.invalidateTag(`org:${superAdminOrgId}`);

        userToAuth = {
          id: superAdminId,
          orgId: superAdminOrgId,
          email: normalizedEmail,
          name: "Platform Superadmin",
          role: "admin",
        };
      } else {
        let foundUser: any = null;
        if (db) {
          try {
            foundUser = await db.query.users.findFirst({
              where: eq(schema.users.email, normalizedEmail),
            });
          } catch (dbErr) {
            console.warn("[Login] Drizzle user lookup fallback:", dbErr);
          }
        }

        if (!foundUser) {
          const supabase = (
            await import("@/lib/supabase/admin")
          ).getSupabaseAdmin();
          if (supabase) {
            try {
              const { data } = await supabase
                .from("users")
                .select("*")
                .eq("email", normalizedEmail)
                .maybeSingle();
              if (data) {
                foundUser = {
                  id: data.id,
                  orgId: data.org_id,
                  email: data.email,
                  name: data.name,
                  passwordHash: data.password_hash,
                  emailVerified: data.email_verified,
                  role: data.role,
                  status: data.status,
                  tokenVersion: data.token_version,
                };
              }
            } catch (sbErr) {
              console.warn("[Login] Supabase user lookup fallback:", sbErr);
            }
          }
        }

        if (!foundUser) {
          return NextResponse.json(
            { success: false, error: "Invalid email or password" },
            { status: 401 },
          );
        }

        if (foundUser.status === "suspended") {
          return NextResponse.json(
            {
              success: false,
              error: "This account has been suspended. Please contact support.",
            },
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

        if (db) {
          try {
            await db
              .update(schema.users)
              .set({ lastLoginAt: new Date() })
              .where(eq(schema.users.id, foundUser.id));
          } catch (updateErr) {
            console.warn("Update lastLoginAt notice:", updateErr);
          }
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
    const hostHeader = request.headers.get("host") || undefined;
    const cookieOptions = getSessionCookieOptions(undefined, hostHeader);

    const isSuperAdmin = isSuperAdminUser(userToAuth);
    const defaultRedirect = isSuperAdmin ? "/admin/vault" : "/app/overview";

    const response = NextResponse.json({
      success: true,
      user: userToAuth,
      isSuperAdmin,
      defaultRedirect,
      message: "Authenticated successfully",
    });

    response.cookies.set({
      ...cookieOptions,
      value: sessionToken,
    });

    return response;
  } catch (error: unknown) {
    return internalErrorResponse(error, "Authentication failed");
  }
}
