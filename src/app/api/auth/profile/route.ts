import { getServerSession, isSuperAdminUser } from "@/lib/auth/server";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  createSessionToken,
  getSessionCookieOptions,
  SessionUser,
} from "@/lib/auth/session";
import { randomBytes } from "crypto";
import { sendVerificationEmail } from "@/lib/services/email/resend";
import { z } from "zod";
import { NextResponse } from "next/server";
import { MemoryCache } from "@/lib/cache/memory-cache";
import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

const updateProfileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").optional(),
  email: z.string().email("Invalid email address").optional(),
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(6, "New password must be at least 6 characters")
    .optional(),
});

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const isSuperAdmin = isSuperAdminUser(session.user);

    const cacheKey = `auth_profile:${session.user.id}`;
    const profileData = await MemoryCache.getOrSet(
      cacheKey,
      async () => {
        // Fast path: if superadmin user, return immediately without external DB dependency
        if (isSuperAdmin) {
          return {
            id: session.user.id,
            name: session.user.name || "Platform Superadmin",
            email: session.user.email,
            role: "admin",
            isSuperAdmin: true,
            status: "active",
            createdAt: new Date().toISOString(),
            avatarUrl: undefined,
          };
        }

        // 1. Try Supabase PostgREST (HTTPS fetch - native & fast in Cloudflare Workers)
        const supabase = (
          await import("@/lib/supabase/admin")
        ).getSupabaseAdmin();
        if (supabase) {
          try {
            const { data: sbUser } = await supabase
              .from("users")
              .select("id, name, email, role, status, created_at, avatar_url")
              .eq("id", session.user.id)
              .maybeSingle();

            if (sbUser) {
              return {
                id: sbUser.id,
                name: sbUser.name,
                email: sbUser.email,
                role: sbUser.role,
                isSuperAdmin: isSuperAdminUser({
                  email: sbUser.email,
                  role: sbUser.role,
                }),
                status: sbUser.status,
                createdAt: sbUser.created_at,
                avatarUrl: sbUser.avatar_url,
              };
            }
          } catch (sbErr) {
            console.warn("[Profile] Supabase user query notice:", sbErr);
          }
        }

        // 2. Fallback to live Drizzle PostgreSQL if available, with strict timeout
        if (db) {
          try {
            const user = await withDbTimeout(
              db.query.users.findFirst({
                where: eq(schema.users.id, session.user.id),
              }),
              2500,
              null,
            );

            if (user) {
              return {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                isSuperAdmin: isSuperAdminUser({
                  email: user.email,
                  role: user.role,
                }),
                status: user.status,
                createdAt: user.createdAt,
                avatarUrl: user.avatarUrl,
              };
            }
          } catch (dbErr) {
            console.warn("[Profile] Drizzle query notice:", dbErr);
          }
        }

        // 3. Fallback to verified session user (guaranteed responsive, never hangs)
        return {
          ...session.user,
          isSuperAdmin: isSuperAdminUser(session.user),
        };
      },
      30, // 30s TTL
      [`user:${session.user.id}`],
    );

    return NextResponse.json({
      success: true,
      data: profileData,
    });
  } catch (error: unknown) {
    return internalErrorResponse(error, "Failed to load profile");
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = await request.json().catch(() => ({}));
    const parseResult = updateProfileSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues[0]?.message || "Invalid input",
        },
        { status: 400 },
      );
    }

    const { name, email, currentPassword, newPassword } = parseResult.data;

    let updatedName = session.user.name;
    let updatedEmail = session.user.email;

    if (isSuperAdminUser(session.user)) {
      if (name && name.trim()) updatedName = name.trim();
      if (email && email.trim()) updatedEmail = email.trim().toLowerCase();
    } else {
      const supabase = (
        await import("@/lib/supabase/admin")
      ).getSupabaseAdmin();
      let currentUser: any = null;

      if (supabase) {
        try {
          const { data } = await supabase
            .from("users")
            .select("*")
            .eq("id", session.user.id)
            .maybeSingle();
          if (data) currentUser = data;
        } catch (sbErr) {
          console.warn("[Profile PATCH] Supabase user query notice:", sbErr);
        }
      }

      if (!currentUser && db) {
        try {
          currentUser = await withDbTimeout(
            db.query.users.findFirst({
              where: eq(schema.users.id, session.user.id),
            }),
            3000,
            null,
          );
        } catch (dbErr) {
          console.warn("[Profile PATCH] Drizzle query notice:", dbErr);
        }
      }

      if (currentUser) {
        const updateData: Record<string, any> = {};

        if (name && name.trim()) {
          updateData.name = name.trim();
          updatedName = updateData.name;
        }

        let emailChanged = false;
        let verificationToken: string | undefined;

        if (
          email &&
          email.trim() &&
          email.toLowerCase() !== (currentUser.email || "").toLowerCase()
        ) {
          const checkEmail = email.toLowerCase().trim();
          let existingEmailUser: any = null;

          if (supabase) {
            const { data } = await supabase
              .from("users")
              .select("id")
              .eq("email", checkEmail)
              .maybeSingle();
            existingEmailUser = data;
          } else if (db) {
            existingEmailUser = await withDbTimeout(
              db.query.users.findFirst({
                where: eq(schema.users.email, checkEmail),
              }),
              2500,
              null,
            );
          }

          if (existingEmailUser && existingEmailUser.id !== currentUser.id) {
            return NextResponse.json(
              {
                success: false,
                error: "Email is already in use by another account",
              },
              { status: 400 },
            );
          }

          updateData.email = checkEmail;
          updatedEmail = checkEmail;
          emailChanged = true;
          verificationToken = randomBytes(32).toString("hex");
          updateData.email_verified = false;
          updateData.emailVerified = false;
          updateData.email_verification_token = verificationToken;
          updateData.emailVerificationToken = verificationToken;
          updateData.email_verification_expires = new Date(
            Date.now() + 24 * 60 * 60 * 1000,
          ).toISOString();
        }

        if (newPassword) {
          if (!currentPassword) {
            return NextResponse.json(
              {
                success: false,
                error: "Current password is required to set a new password",
              },
              { status: 400 },
            );
          }

          const passwordHash =
            currentUser.password_hash || currentUser.passwordHash;
          const isCurrentValid = passwordHash
            ? await verifyPassword(currentPassword, passwordHash)
            : false;

          if (!isCurrentValid) {
            return NextResponse.json(
              { success: false, error: "Incorrect current password" },
              { status: 400 },
            );
          }

          const nextTokenVersion =
            (currentUser.token_version ?? currentUser.tokenVersion ?? 1) + 1;
          const newHashed = await hashPassword(newPassword);
          updateData.password_hash = newHashed;
          updateData.passwordHash = newHashed;
          updateData.token_version = nextTokenVersion;
          updateData.tokenVersion = nextTokenVersion;
        }

        if (supabase && Object.keys(updateData).length > 0) {
          try {
            const sbPayload: Record<string, any> = {};
            if (updateData.name) sbPayload.name = updateData.name;
            if (updateData.email) sbPayload.email = updateData.email;
            if (updateData.password_hash)
              sbPayload.password_hash = updateData.password_hash;
            if (updateData.token_version)
              sbPayload.token_version = updateData.token_version;
            if (updateData.email_verified !== undefined)
              sbPayload.email_verified = updateData.email_verified;
            if (updateData.email_verification_token)
              sbPayload.email_verification_token =
                updateData.email_verification_token;
            if (updateData.email_verification_expires)
              sbPayload.email_verification_expires =
                updateData.email_verification_expires;

            await supabase
              .from("users")
              .update(sbPayload)
              .eq("id", currentUser.id);
          } catch (sbUpdateErr) {
            console.warn(
              "[Profile PATCH] Supabase update notice:",
              sbUpdateErr,
            );
          }
        }

        if (db && Object.keys(updateData).length > 0) {
          try {
            const drizzleData: Partial<typeof schema.users.$inferInsert> = {};
            if (updateData.name) drizzleData.name = updateData.name;
            if (updateData.email) drizzleData.email = updateData.email;
            if (updateData.passwordHash)
              drizzleData.passwordHash = updateData.passwordHash;
            if (updateData.tokenVersion)
              drizzleData.tokenVersion = updateData.tokenVersion;
            if (updateData.emailVerified !== undefined)
              drizzleData.emailVerified = updateData.emailVerified;
            if (updateData.emailVerificationToken)
              drizzleData.emailVerificationToken =
                updateData.emailVerificationToken;
            if (updateData.email_verification_expires)
              drizzleData.emailVerificationExpires = new Date(
                updateData.email_verification_expires,
              );

            await withDbTimeout(
              db
                .update(schema.users)
                .set(drizzleData)
                .where(eq(schema.users.id, currentUser.id)),
              3000,
              null,
            );
          } catch (dbErr) {
            console.warn("[Profile PATCH] Drizzle update notice:", dbErr);
          }
        }

        if (emailChanged && verificationToken) {
          void sendVerificationEmail({
            to: updatedEmail,
            name: updatedName,
            token: verificationToken,
          }).catch((err) => console.warn("Verification email failed:", err));
        }
      } else {
        if (name) updatedName = name.trim();
        if (email) updatedEmail = email.trim();
      }
    }

    // Refresh session token so client cookie has latest name, email, and tokenVersion
    const updatedUser: SessionUser = {
      ...session.user,
      name: updatedName,
      email: updatedEmail,
      tokenVersion: (session.user.tokenVersion ?? 1) + (newPassword ? 1 : 0),
    };
    const newToken = await createSessionToken(updatedUser);
    const cookieOptions = getSessionCookieOptions();

    MemoryCache.invalidateTag(`user:${session.user.id}`);
    MemoryCache.invalidateKey(`auth_profile:${session.user.id}`);

    const response = NextResponse.json({
      success: true,
      message: "Profile updated successfully.",
      data: {
        id: session.user.id,
        name: updatedName,
        email: updatedEmail,
      },
    });

    response.cookies.set({
      ...cookieOptions,
      value: newToken,
    });

    return response;
  } catch (error: unknown) {
    return internalErrorResponse(error, "Failed to update profile");
  }
}
