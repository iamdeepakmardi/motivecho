import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { eq, and, gt } from "drizzle-orm";
import { hashPassword } from "@/lib/auth/password";
import { enforceRateLimit } from "@/lib/security/rate-limiter";
import { recordAuditLog } from "@/lib/services/audit";

const resetSchema = z.object({
  token: z.string().min(10, "Valid reset token required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function POST(request: Request) {
  try {
    // Rate limit: 10 attempts per minute per IP
    const rl = enforceRateLimit(request, {
      limit: 10,
      windowMs: 60 * 1000,
      keyPrefix: "auth_reset_password",
    });

    if (rl.limited && rl.response) {
      return rl.response;
    }

    const body = await request.json().catch(() => ({}));
    const parseResult = resetSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues[0]?.message || "Invalid input",
        },
        { status: 400 },
      );
    }

    const { token, password } = parseResult.data;

    if (!db) {
      return NextResponse.json({
        success: true,
        message: "Password updated successfully.",
      });
    }

    const now = new Date();
    const user = await db.query.users.findFirst({
      where: and(
        eq(schema.users.resetPasswordToken, token),
        gt(schema.users.resetPasswordExpires, now),
      ),
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Password reset link is invalid or has expired. Please request a new one.",
        },
        { status: 400 },
      );
    }

    const newHashedPassword = await hashPassword(password);
    const nextTokenVersion = (user.tokenVersion ?? 1) + 1;

    await db
      .update(schema.users)
      .set({
        passwordHash: newHashedPassword,
        resetPasswordToken: null,
        resetPasswordExpires: null,
        tokenVersion: nextTokenVersion,
      })
      .where(eq(schema.users.id, user.id));

    if (user.orgId) {
      await recordAuditLog({
        orgId: user.orgId,
        userId: user.id,
        actorEmail: user.email,
        action: "auth.password_reset",
        targetType: "auth",
        targetId: user.id,
        details: { tokenVersion: nextTokenVersion },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Password has been reset successfully. You can now sign in.",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Reset failed";
    console.error("POST /api/auth/reset-password error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
