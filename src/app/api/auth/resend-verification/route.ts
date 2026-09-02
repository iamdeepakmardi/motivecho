import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { getServerSession } from "@/lib/auth/server";
import { sendVerificationEmail } from "@/lib/services/email/resend";
import { enforceRateLimit } from "@/lib/security/rate-limiter";
import { randomBytes } from "crypto";

export async function POST(request: Request) {
  try {
    const rl = enforceRateLimit(request, {
      limit: 3,
      windowMs: 10 * 60 * 1000,
      keyPrefix: "resend_verification",
    });
    if (rl.limited && rl.response) return rl.response;

    const body = await request.json().catch(() => ({}));
    const session = await getServerSession(request);
    const targetEmail = (body.email || session?.user?.email || "")
      .toLowerCase()
      .trim();

    if (!targetEmail) {
      return NextResponse.json(
        { success: false, error: "Email address is required" },
        { status: 400 },
      );
    }

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database unavailable" },
        { status: 503 },
      );
    }

    const user = await db.query.users.findFirst({
      where: eq(schema.users.email, targetEmail),
    });

    if (!user) {
      // Generic success to prevent account enumeration
      return NextResponse.json({
        success: true,
        message:
          "If an unverified account exists with this email, a verification link has been sent.",
      });
    }

    if (user.emailVerified) {
      return NextResponse.json({
        success: true,
        message:
          "This email address is already verified. You can log in directly.",
      });
    }

    const token = randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await db
      .update(schema.users)
      .set({
        emailVerificationToken: token,
        emailVerificationExpires: expires,
      })
      .where(eq(schema.users.id, user.id));

    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      token,
    });

    return NextResponse.json({
      success: true,
      message: "Verification email sent. Please check your inbox.",
    });
  } catch (error) {
    console.error("POST /api/auth/resend-verification error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to send verification email" },
      { status: 500 },
    );
  }
}
