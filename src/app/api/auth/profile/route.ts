import { getServerSession, isSuperAdminUser } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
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

const updateProfileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").optional(),
  email: z.string().email("Invalid email address").optional(),
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(6, "New password must be at least 6 characters")
    .optional(),
});

import { MemoryCache } from "@/lib/cache/memory-cache";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const cacheKey = `auth_profile:${session.user.id}`;
    const profileData = await MemoryCache.getOrSet(
      cacheKey,
      async () => {
        if (db) {
          const user = await db.query.users.findFirst({
            where: eq(schema.users.id, session.user.id),
          });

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
        }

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
    const message =
      error instanceof Error ? error.message : "Failed to load profile";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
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

    if (db) {
      const currentUser = await db.query.users.findFirst({
        where: eq(schema.users.id, session.user.id),
      });

      if (!currentUser) {
        return NextResponse.json(
          { success: false, error: "User not found" },
          { status: 404 },
        );
      }

      const updateData: Partial<typeof schema.users.$inferInsert> = {};

      if (name && name.trim()) {
        updateData.name = name.trim();
        updatedName = updateData.name;
      }

      let emailChanged = false;
      let verificationToken: string | undefined;

      if (email && email.trim() && email.toLowerCase() !== currentUser.email) {
        const existingEmail = await db.query.users.findFirst({
          where: eq(schema.users.email, email.toLowerCase().trim()),
        });
        if (existingEmail && existingEmail.id !== currentUser.id) {
          return NextResponse.json(
            {
              success: false,
              error: "Email is already in use by another account",
            },
            { status: 400 },
          );
        }
        updateData.email = email.toLowerCase().trim();
        updatedEmail = updateData.email;
        emailChanged = true;
        verificationToken = randomBytes(32).toString("hex");
        updateData.emailVerified = false;
        updateData.emailVerificationToken = verificationToken;
        updateData.emailVerificationExpires = new Date(
          Date.now() + 24 * 60 * 60 * 1000,
        );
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

        const isCurrentValid = currentUser.passwordHash
          ? await verifyPassword(currentPassword, currentUser.passwordHash)
          : false;

        if (!isCurrentValid) {
          return NextResponse.json(
            { success: false, error: "Incorrect current password" },
            { status: 400 },
          );
        }

        const nextTokenVersion = (currentUser.tokenVersion ?? 1) + 1;
        updateData.passwordHash = await hashPassword(newPassword);
        updateData.tokenVersion = nextTokenVersion;
      }

      if (Object.keys(updateData).length > 0) {
        await db
          .update(schema.users)
          .set(updateData)
          .where(eq(schema.users.id, currentUser.id));

        if (emailChanged && verificationToken) {
          void sendVerificationEmail({
            to: updatedEmail,
            name: updatedName,
            token: verificationToken,
          }).catch((err) => console.warn("Verification email failed:", err));
        }
      }
    } else {
      if (name) updatedName = name.trim();
      if (email) updatedEmail = email.trim();
    }

    // Refresh session token so client cookie has latest name, email, and tokenVersion
    const updatedUser: SessionUser = {
      ...session.user,
      name: updatedName,
      email: updatedEmail,
      tokenVersion: db
        ? (session.user.tokenVersion ?? 1) + (newPassword ? 1 : 0)
        : 1,
    };
    const newToken = await createSessionToken(updatedUser);
    const cookieOptions = getSessionCookieOptions();

    MemoryCache.invalidateTag(`user:${session.user.id}`);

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
    const message =
      error instanceof Error ? error.message : "Failed to update profile";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
