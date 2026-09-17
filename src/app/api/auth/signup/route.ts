import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import {
  createSessionToken,
  getSessionCookieOptions,
  SessionUser,
} from "@/lib/auth/session";
import { enforceRateLimit } from "@/lib/security/rate-limiter";

import { hashPassword } from "@/lib/auth/password";
import { sendVerificationEmail } from "@/lib/services/email/resend";
import { randomBytes } from "crypto";

const signupSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  companyName: z.string().optional(),
  plan: z.enum(["free", "pro"]).optional(),
});

export async function POST(request: Request) {
  try {
    // Rate limit: 10 signup attempts per minute per IP
    const rl = enforceRateLimit(request, {
      limit: 10,
      windowMs: 60 * 1000,
      keyPrefix: "auth_signup",
    });

    if (rl.limited && rl.response) {
      return rl.response;
    }

    const body = await request.json().catch(() => ({}));
    const parseResult = signupSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues[0]?.message || "Invalid input data",
        },
        { status: 400 },
      );
    }

    const { name, email, password, companyName, plan } = parseResult.data;
    const normalizedEmail = email.toLowerCase().trim();
    const assignedTier = plan === "pro" ? "pro" : "free";

    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    if (supabase) {
      try {
        const { data: existingUser } = await supabase
          .from("users")
          .select("id")
          .eq("email", normalizedEmail)
          .maybeSingle();

        if (existingUser) {
          return NextResponse.json(
            {
              success: false,
              error: "An account with this email address already exists.",
            },
            { status: 400 },
          );
        }
      } catch (sbErr) {
        console.warn("[Signup] Supabase user check notice:", sbErr);
      }
    } else if (db) {
      try {
        const { withDbTimeout } = await import("@/lib/db");
        const existing = await withDbTimeout(
          db.query.users.findFirst({
            where: eq(schema.users.email, normalizedEmail),
          }),
          1500,
          null,
        );

        if (existing) {
          return NextResponse.json(
            {
              success: false,
              error: "An account with this email address already exists.",
            },
            { status: 400 },
          );
        }
      } catch (dbErr) {
        console.warn("[Signup] DB user check notice:", dbErr);
      }
    }

    const userId = `user-${Date.now()}`;
    const orgId = `org-${Date.now()}`;
    const organizationName = companyName?.trim() || `${name}'s Organization`;
    const hashedPassword = await hashPassword(password);
    const verificationToken = randomBytes(32).toString("hex");
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    let provisioned = false;

    // 1. Primary Edge Layer: Supabase PostgREST (HTTPS fetch — never hangs TCP sockets on Cloudflare Workers)
    if (supabase) {
      try {
        const { error: orgErr } = await supabase.from("organizations").insert({
          id: orgId,
          name: organizationName,
          tier: assignedTier,
          status: "active",
          onboarding_completed: false,
        });

        if (!orgErr) {
          const { error: userErr } = await supabase.from("users").insert({
            id: userId,
            org_id: orgId,
            email: normalizedEmail,
            name,
            password_hash: hashedPassword,
            email_verified: false,
            email_verification_token: verificationToken,
            email_verification_expires: verificationExpires.toISOString(),
            role: "admin",
            status: "active",
            token_version: 1,
            last_login_at: new Date().toISOString(),
          });

          if (!userErr) {
            provisioned = true;
            await supabase
              .from("user_notification_settings")
              .insert({
                user_id: userId,
                high_impact_email: true,
                weekly_digest_email: true,
                competitor_added_email: true,
              });
          } else {
            console.error("[Signup] Supabase user insert error:", userErr);
          }
        } else {
          console.error("[Signup] Supabase org insert error:", orgErr);
        }
      } catch (sbErr) {
        console.error("[Signup] Supabase provisioning error:", sbErr);
      }
    }

    // 2. Secondary Layer: Drizzle Direct with strict timeout ONLY if Supabase was not used
    if (!provisioned && db) {
      try {
        const { withDbTimeout } = await import("@/lib/db");
        await withDbTimeout(
          (async () => {
            await db
              .insert(schema.organizations)
              .values({
                id: orgId,
                name: organizationName,
                tier: assignedTier,
              })
              .onConflictDoNothing();

            await db
              .insert(schema.users)
              .values({
                id: userId,
                orgId,
                email: normalizedEmail,
                name,
                passwordHash: hashedPassword,
                emailVerified: false,
                emailVerificationToken: verificationToken,
                emailVerificationExpires: verificationExpires,
                role: "admin",
                status: "active",
                lastLoginAt: new Date(),
              })
              .onConflictDoNothing();

            await db
              .insert(schema.userNotificationSettings)
              .values({
                userId,
                highImpactEmail: true,
                weeklyDigestEmail: true,
                competitorAddedEmail: true,
              })
              .onConflictDoNothing();

            provisioned = true;
          })(),
          1500,
          null,
        );
      } catch (dbErr) {
        console.warn("[Signup] Drizzle provisioning notice:", dbErr);
      }
    }

    if (!provisioned && process.env.NODE_ENV === "production") {
      return NextResponse.json(
        {
          success: false,
          error: "Failed to provision account database records. Please try again.",
        },
        { status: 500 },
      );
    }

    // Send verification email (non-blocking)
    sendVerificationEmail({
      to: normalizedEmail,
      name,
      token: verificationToken,
    }).catch((err) => console.warn("Verification email failed:", err));

    const user: SessionUser = {
      id: userId,
      orgId,
      email: normalizedEmail,
      name,
      role: "admin",
    };

    const sessionToken = await createSessionToken(user);
    const cookieOptions = getSessionCookieOptions();

    const response = NextResponse.json(
      {
        success: true,
        user,
        message: "Account and workspace provisioned successfully.",
      },
      { status: 201 },
    );

    response.cookies.set({
      ...cookieOptions,
      value: sessionToken,
    });

    return response;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Signup failed";
    console.error("POST /api/auth/signup error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
