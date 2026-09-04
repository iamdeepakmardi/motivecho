import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { enforceRateLimit } from "@/lib/security/rate-limiter";
import { Resend } from "resend";
import { getFromEmail } from "@/lib/services/email/resend";

const forgotSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (
    !apiKey ||
    apiKey.startsWith("re_123456") ||
    apiKey.includes("your-resend") ||
    apiKey.length < 20
  ) {
    return null;
  }
  try {
    return new Resend(apiKey);
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    // Rate limit: 5 password reset requests per 10 minutes per IP
    const rl = enforceRateLimit(request, {
      limit: 5,
      windowMs: 10 * 60 * 1000,
      keyPrefix: "auth_forgot_password",
    });

    if (rl.limited && rl.response) {
      return rl.response;
    }

    const body = await request.json().catch(() => ({}));
    const parseResult = forgotSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues[0]?.message || "Invalid email",
        },
        { status: 400 },
      );
    }

    const email = parseResult.data.email.toLowerCase().trim();

    let user: { id: string; name: string; email: string } | null = null;
    const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
    const resetToken = Array.from(tokenBytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour expiry

    // 1. Primary: Supabase PostgREST
    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    if (supabase) {
      try {
        const { data: sbUser } = await supabase
          .from("users")
          .select("id, name, email")
          .eq("email", email)
          .maybeSingle();

        if (sbUser) {
          user = sbUser;
          await supabase
            .from("users")
            .update({
              reset_password_token: resetToken,
              reset_password_expires: resetExpires.toISOString(),
            })
            .eq("id", sbUser.id);
        }
      } catch (sbErr) {
        console.warn("[ForgotPassword] Supabase user lookup notice:", sbErr);
      }
    }

    // 2. Secondary: Drizzle fallback with timeout
    if (!user && db) {
      try {
        const { withDbTimeout } = await import("@/lib/db");
        const dbUser = await withDbTimeout(
          () =>
            db!.query.users.findFirst({
              where: eq(schema.users.email, email),
            }),
          1500,
          null,
        );

        if (dbUser) {
          user = { id: dbUser.id, name: dbUser.name, email: dbUser.email };
          await withDbTimeout(
            () =>
              db!
                .update(schema.users)
                .set({
                  resetPasswordToken: resetToken,
                  resetPasswordExpires: resetExpires,
                })
                .where(eq(schema.users.id, dbUser.id)),
            1500,
            null,
          );
        }
      } catch (dbErr) {
        console.warn("[ForgotPassword] DB user lookup notice:", dbErr);
      }
    }

    if (user) {
      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com";
      const resetUrl = `${appUrl}/reset-password?token=${resetToken}&email=${encodeURIComponent(email)}`;

      const resend = getResendClient();
      const fromEmail = getFromEmail();

      if (resend) {
        try {
          await resend.emails.send({
            from: fromEmail,
            to: email,
            subject: "🔐 Reset your Competitor Radar password",
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; color: #111; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px;">
                <h2 style="color: #0f172a; margin-top: 0;">Password Reset Request</h2>
                <p>Hi ${user.name},</p>
                <p>We received a request to reset your password for your Competitor Radar workspace account.</p>
                <div style="margin: 24px 0;">
                  <a href="${resetUrl}" style="background-color: #6366f1; color: #ffffff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; display: inline-block;">Reset Password</a>
                </div>
                <p style="font-size: 13px; color: #64748b;">This link is valid for 60 minutes. If you did not request a password reset, you can safely ignore this email.</p>
                <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
                <p style="font-size: 12px; color: #94a3b8;">Competitor Radar Intelligence Engine • Automated Security Notification</p>
              </div>
            `,
          });
        } catch (emailErr) {
          console.warn(
            "Failed to dispatch password reset email via Resend:",
            emailErr,
          );
        }
      } else {
        console.log(`[Password Reset Token] For ${email}: ${resetUrl}`);
      }
    }

    // Always return success to prevent user email enumeration attacks
    return NextResponse.json({
      success: true,
      message:
        "If an account with that email exists, password reset instructions have been sent.",
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Password reset failed";
    console.error("POST /api/auth/forgot-password error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
