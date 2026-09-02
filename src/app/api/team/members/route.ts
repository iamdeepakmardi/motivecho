import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";
import { randomBytes } from "crypto";
import { Resend } from "resend";

const inviteSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  role: z.enum(["admin", "user", "viewer"]).default("user"),
});

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey.startsWith("re_123456") || apiKey.length < 20) {
    return null;
  }
  try {
    return new Resend(apiKey);
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const orgId = session.user.orgId;

    if (db) {
      const members = await db.query.users.findMany({
        where: eq(schema.users.orgId, orgId),
        orderBy: [desc(schema.users.createdAt)],
      });

      return NextResponse.json({
        success: true,
        data: members.map((m) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          role: m.role,
          status: m.status,
          lastLoginAt: m.lastLoginAt,
          createdAt: m.createdAt,
        })),
      });
    }

    return NextResponse.json({
      success: true,
      data: [
        {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          role: session.user.role,
          status: "active",
          createdAt: new Date(),
        },
      ],
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch team members";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (session.user.role === "viewer") {
      return NextResponse.json(
        { success: false, error: "Viewers cannot invite team members" },
        { status: 403 },
      );
    }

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

    const { name, email, role } = parseResult.data;
    const normalizedEmail = email.toLowerCase().trim();
    const orgId = session.user.orgId;

    if (db) {
      const existing = await db.query.users.findFirst({
        where: eq(schema.users.email, normalizedEmail),
      });

      if (existing) {
        if (existing.orgId === orgId) {
          return NextResponse.json(
            {
              success: false,
              error: "This user is already a member of your workspace.",
            },
            { status: 400 },
          );
        }
        return NextResponse.json(
          {
            success: false,
            error:
              "An account with this email already belongs to another organization.",
          },
          { status: 400 },
        );
      }

      const tempPassword = randomBytes(16).toString("hex");
      const hashedPassword = await hashPassword(tempPassword);
      const newUserId = `user-${Date.now()}`;

      await db.insert(schema.users).values({
        id: newUserId,
        orgId,
        name: name.trim(),
        email: normalizedEmail,
        passwordHash: hashedPassword,
        emailVerified: true,
        role,
        status: "active",
      });

      await db.insert(schema.userNotificationSettings).values({
        userId: newUserId,
        highImpactEmail: true,
        weeklyDigestEmail: true,
        competitorAddedEmail: false,
      });

      // Dispatch invitation email
      const resend = getResendClient();
      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL || "https://competitorradar.io";
      const loginUrl = `${appUrl}/login`;
      const fromEmail =
        process.env.RESEND_FROM_EMAIL ||
        "Competitor Radar <alerts@iamdeepakmardi.xyz>";

      if (resend) {
        try {
          await resend.emails.send({
            from: fromEmail,
            to: normalizedEmail,
            subject: `👋 You've been invited to join ${session.user.name}'s workspace on Competitor Radar`,
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 28px; color: #111; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0;">
                <h2 style="color: #0f172a; margin-top: 0;">Workspace Invitation</h2>
                <p>Hi ${name},</p>
                <p><strong>${session.user.name}</strong> has invited you to collaborate on competitive intelligence in their workspace with the role of <strong>${role.toUpperCase()}</strong>.</p>
                <div style="background: #f8fafc; padding: 16px; border-radius: 6px; margin: 20px 0; border: 1px solid #e2e8f0;">
                  <p style="margin: 0 0 6px 0; font-size: 13px; color: #64748b;">Temporary Sign-In Password:</p>
                  <code style="font-size: 15px; font-weight: 600; color: #0f172a; background: #e2e8f0; padding: 4px 8px; border-radius: 4px;">${tempPassword}</code>
                  <p style="margin: 8px 0 0 0; font-size: 12px; color: #64748b;">You can update your password anytime in workspace settings.</p>
                </div>
                <div style="margin: 24px 0;">
                  <a href="${loginUrl}" style="background-color: #6366f1; color: #ffffff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; display: inline-block;">Log in to Workspace</a>
                </div>
                <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
                <p style="font-size: 12px; color: #94a3b8;">Competitor Radar Intelligence Engine • Automated Notification</p>
              </div>
            `,
          });
        } catch (emailErr) {
          console.warn("[Team API] Failed to send invite email:", emailErr);
        }
      }

      return NextResponse.json({
        success: true,
        message: `Invitation sent to ${normalizedEmail}`,
        data: {
          id: newUserId,
          name: name.trim(),
          email: normalizedEmail,
          role,
          status: "active",
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: `Simulated invitation sent to ${normalizedEmail}`,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to invite member";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
