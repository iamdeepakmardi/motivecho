import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";
import { randomBytes } from "crypto";
import { Resend } from "resend";
import { recordAuditLog } from "@/lib/services/audit";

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

      const inviteToken = randomBytes(32).toString("hex");
      const inviteExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const newUserId = `user-${Date.now()}`;

      await db.insert(schema.users).values({
        id: newUserId,
        orgId,
        name: name.trim(),
        email: normalizedEmail,
        passwordHash: null,
        emailVerified: true,
        resetPasswordToken: inviteToken,
        resetPasswordExpires: inviteExpires,
        role,
        status: "active",
      });

      await db.insert(schema.userNotificationSettings).values({
        userId: newUserId,
        highImpactEmail: true,
        weeklyDigestEmail: true,
        competitorAddedEmail: false,
      });

      // Dispatch invitation email with secure activation link
      const resend = getResendClient();
      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL || "https://competitorradar.io";
      const acceptInviteUrl = `${appUrl}/accept-invite?token=${inviteToken}&email=${encodeURIComponent(normalizedEmail)}`;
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
                <p>Click the button below to accept the invitation and establish your secure account password. This link is valid for 24 hours.</p>
                <div style="margin: 24px 0;">
                  <a href="${acceptInviteUrl}" style="background-color: #6366f1; color: #ffffff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; display: inline-block;">Accept Invitation & Set Password</a>
                </div>
                <p style="font-size: 13px; color: #64748b;">If the button does not work, copy and paste this link into your browser:<br/><a href="${acceptInviteUrl}" style="color: #6366f1;">${acceptInviteUrl}</a></p>
                <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
                <p style="font-size: 12px; color: #94a3b8;">Competitor Radar Intelligence Engine • Automated Security Notification</p>
              </div>
            `,
          });
        } catch (emailErr) {
          console.warn("[Team API] Failed to send invite email:", emailErr);
        }
      }

      await recordAuditLog({
        orgId,
        userId: session.user.id,
        actorEmail: session.user.email,
        action: "member.invited",
        targetType: "member",
        targetId: newUserId,
        details: {
          email: normalizedEmail,
          role,
          invitedBy: session.user.email,
        },
      });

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
