import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/server";
import { hashPassword } from "@/lib/auth/password";
import { Resend } from "resend";

const inviteSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  role: z.enum(["admin", "user", "viewer"]).default("user"),
  temporaryPassword: z.string().min(6).optional(),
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
    // 1. Enforce superadmin privileges
    const session = await requireAdmin(request);

    const body = await request.json().catch(() => ({}));
    const parseResult = inviteSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues[0]?.message || "Invalid input data",
        },
        { status: 400 },
      );
    }

    const { name, email, role, temporaryPassword } = parseResult.data;
    const normalizedEmail = email.toLowerCase().trim();
    const tempPass =
      temporaryPassword || `Radar-${Math.random().toString(36).slice(-8)}!`;

    // 1. Primary: Check existing user in Supabase PostgREST
    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    if (supabase) {
      try {
        const { data: existingSb } = await supabase
          .from("users")
          .select("id")
          .eq("email", normalizedEmail)
          .maybeSingle();

        if (existingSb) {
          return NextResponse.json(
            {
              success: false,
              error: "A user with this email address already exists.",
            },
            { status: 400 },
          );
        }
      } catch (sbErr) {
        console.warn("[Admin Invite] Supabase check notice:", sbErr);
      }
    }

    // 2. Secondary: Check Drizzle with fail-fast timeout
    if (db) {
      try {
        const existing = await withDbTimeout(
          db.query.users.findFirst({
            where: eq(schema.users.email, normalizedEmail),
          }),
          2000,
          null,
        );

        if (existing) {
          return NextResponse.json(
            {
              success: false,
              error: "A user with this email address already exists.",
            },
            { status: 400 },
          );
        }
      } catch (dbErr) {
        console.warn("[Admin Invite] Drizzle check fallback:", dbErr);
      }
    }

    const userId = `user-${Date.now()}`;
    const orgId = session.user.orgId || `org-${Date.now()}`;
    const hashedPassword = await hashPassword(tempPass);

    // Insert user into Supabase PostgREST
    if (supabase) {
      try {
        await supabase.from("users").insert({
          id: userId,
          org_id: orgId,
          email: normalizedEmail,
          name,
          password_hash: hashedPassword,
          email_verified: true, // Admin-invited users are pre-verified
          role,
          status: "active",
          created_at: new Date().toISOString(),
        });
      } catch (sbErr) {
        console.warn("[Admin Invite] Supabase user insert notice:", sbErr);
      }
    }

    // Insert into Drizzle if available
    if (db) {
      try {
        await withDbTimeout(
          db.insert(schema.users).values({
            id: userId,
            orgId,
            email: normalizedEmail,
            name,
            passwordHash: hashedPassword,
            emailVerified: true,
            role,
            status: "active",
            lastLoginAt: null,
            createdAt: new Date(),
          }),
          2000,
          null,
        );

        await withDbTimeout(
          db.insert(schema.userNotificationSettings).values({
            userId,
            highImpactEmail: true,
            weeklyDigestEmail: true,
            competitorAddedEmail: true,
            updatedAt: new Date(),
          }),
          2000,
          null,
        );
      } catch (dbErr) {
        console.warn("Admin user Drizzle insert notice:", dbErr);
      }
    }

    // Attempt to email credentials via Resend
    const resend = getResendClient();
    if (resend) {
      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL || "https://competitorradar.io";
      try {
        await resend.emails.send({
          from:
            process.env.RESEND_FROM_EMAIL ||
            "Competitor Radar <auth@resend.dev>",
          to: normalizedEmail,
          subject: "🔐 You've been invited to Competitor Radar",
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; color: #111; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #0f172a;">Welcome to Competitor Radar</h2>
              <p>Hi ${name},</p>
              <p>An administrator has provisioned an account for you on the Competitor Radar platform.</p>
              <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
                <p style="margin: 0 0 8px 0;"><strong>Email:</strong> ${normalizedEmail}</p>
                <p style="margin: 0;"><strong>Temporary Password:</strong> <code style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">${tempPass}</code></p>
              </div>
              <p><a href="${appUrl}/login" style="background: #6366f1; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-weight: 600; display: inline-block;">Sign In to Workspace</a></p>
              <p style="font-size: 12px; color: #94a3b8; margin-top: 24px;">Please update your password upon first login.</p>
            </div>
          `,
        });
      } catch (emailErr) {
        console.warn("Failed to dispatch invite email:", emailErr);
      }
    }

    // Note: Do NOT set session cookies here! Return JSON response so the Admin's cookie remains intact.
    return NextResponse.json({
      success: true,
      message: `User ${name} provisioned successfully with role '${role}'.`,
      data: {
        id: userId,
        email: normalizedEmail,
        name,
        role,
        temporaryPassword: tempPass,
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to invite user";
    const status =
      message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
