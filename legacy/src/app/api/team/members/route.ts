import { NextResponse } from "next/server";
import { getServerSession, isSuperAdminUser } from "@/lib/auth/server";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { z } from "zod";
import { randomBytes } from "crypto";
import { Resend } from "resend";
import { recordAuditLog } from "@/lib/services/audit";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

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

    // 1. Primary: Supabase PostgREST (Edge safe)
    const supabase = getSupabaseAdmin();
    if (supabase) {
      const { data, error } = await supabase
        .from("users")
        .select("id, name, email, role, status, last_login_at, created_at")
        .eq("org_id", orgId)
        .order("created_at", { ascending: false });

      if (!error && data) {
        return NextResponse.json({
          success: true,
          data: data.map((m) => ({
            id: m.id,
            name: m.name,
            email: m.email,
            role: m.role,
            status: m.status,
            lastLoginAt: m.last_login_at,
            createdAt: m.created_at,
          })),
        });
      }
    }

    // 2. Secondary: Drizzle with timeout guard
    if (db) {
      const members = await withDbTimeout(
        () =>
          db!.query.users.findMany({
            where: eq(schema.users.orgId, orgId),
            orderBy: [desc(schema.users.createdAt)],
          }),
        1500,
        null,
      );

      if (members) {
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
          createdAt: new Date().toISOString(),
        },
      ],
    });
  } catch (error: unknown) {
    return internalErrorResponse(error, "Failed to fetch team members");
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

    // Security Gate: Only Workspace Admins and Platform Superadmins can invite team members
    const isSuperAdmin = isSuperAdminUser(session.user);
    if (session.user.role !== "admin" && !isSuperAdmin) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Forbidden: Only workspace administrators can invite team members.",
        },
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

    const supabase = getSupabaseAdmin();
    const inviteToken = randomBytes(32).toString("hex");
    const inviteExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const newUserId = `user-${Date.now()}-${randomBytes(4).toString("hex")}`;

    // 0. Enforce workspace tier seat limits
    let orgTier = "free";
    let memberCount = 1;

    try {
      if (supabase) {
        const { data: org } = await supabase
          .from("organizations")
          .select("tier")
          .eq("id", orgId)
          .maybeSingle();
        if (org?.tier) orgTier = org.tier.toLowerCase();

        const { count } = await supabase
          .from("users")
          .select("id", { count: "exact", head: true })
          .eq("org_id", orgId);
        if (typeof count === "number") memberCount = count;
      } else if (db) {
        const org = await withDbTimeout(
          () =>
            db!.query.organizations.findFirst({
              where: eq(schema.organizations.id, orgId),
              columns: { tier: true },
            }),
          1500,
          null,
        );
        if (org?.tier) orgTier = org.tier.toLowerCase();

        const members = await withDbTimeout(
          () =>
            db!.query.users.findMany({
              where: eq(schema.users.orgId, orgId),
              columns: { id: true },
            }),
          1500,
          [],
        );
        if (members) memberCount = members.length;
      }
    } catch (seatErr) {
      console.warn("[POST /api/team/members] Seat verification notice:", seatErr);
    }

    const maxSeats = orgTier === "pro" ? 10 : 1;
    if (memberCount >= maxSeats) {
      return NextResponse.json(
        {
          success: false,
          code: "TIER_SEAT_LIMIT_REACHED",
          error:
            orgTier === "free"
              ? "The Free (Scout) plan is limited to 1 user seat. Upgrade to Radar Pro to invite team members."
              : `Your workspace has reached the limit of ${maxSeats} seats for the ${orgTier.toUpperCase()} plan. Contact Enterprise sales for custom team expansion.`,
        },
        { status: 403 },
      );
    }

    // 1. Primary: Supabase PostgREST execution
    if (supabase) {
      const { data: existing } = await supabase
        .from("users")
        .select("id, org_id, email")
        .eq("email", normalizedEmail)
        .maybeSingle();

      if (existing) {
        if (existing.org_id === orgId) {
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

      await supabase.from("users").insert({
        id: newUserId,
        org_id: orgId,
        name: name.trim(),
        email: normalizedEmail,
        password_hash: null,
        email_verified: true,
        reset_password_token: inviteToken,
        reset_password_expires: inviteExpires.toISOString(),
        role,
        status: "active",
        token_version: 1,
      });

      await supabase.from("user_notification_settings").insert({
        user_id: newUserId,
        high_impact_email: true,
        weekly_digest_email: true,
        competitor_added_email: false,
      });
    } else if (db) {
      // 2. Secondary: Drizzle fallback with timeout guard
      const existing = await withDbTimeout(
        () =>
          db!.query.users.findFirst({
            where: eq(schema.users.email, normalizedEmail),
          }),
        1500,
        null,
      );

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

      await withDbTimeout(
        () =>
          db!.insert(schema.users).values({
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
          }),
        1500,
        null,
      );

      await withDbTimeout(
        () =>
          db!.insert(schema.userNotificationSettings).values({
            userId: newUserId,
            highImpactEmail: true,
            weeklyDigestEmail: true,
            competitorAddedEmail: false,
          }),
        1500,
        null,
      );
    }

    // Dispatch invitation email with secure activation link
    const resend = getResendClient();
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com";
    const acceptInviteUrl = `${appUrl}/accept-invite?token=${inviteToken}&email=${encodeURIComponent(normalizedEmail)}`;
    const fromEmail =
      process.env.RESEND_FROM_EMAIL || "Motivecho <alerts@iamdeepakmardi.xyz>";

    if (resend) {
      try {
        await resend.emails.send({
          from: fromEmail,
          to: normalizedEmail,
          subject: `👋 You've been invited to join ${session.user.name}'s workspace on Motivecho`,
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
              <p style="font-size: 12px; color: #94a3b8;">Motivecho Intelligence Engine • Automated Security Notification</p>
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
  } catch (error: unknown) {
    return internalErrorResponse(error, "Failed to invite member");
  }
}
