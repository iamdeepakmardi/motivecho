import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { getServerSession } from "@/lib/auth/server";
import { getCompetitors } from "@/lib/services/competitors";
import { getChanges } from "@/lib/services/changes";
import { getAlerts } from "@/lib/services/alerts";
import { getReports } from "@/lib/services/reports";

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

    const [competitors, changes, alerts, reports] = await Promise.all([
      getCompetitors(orgId),
      getChanges({ limit: 500 }, orgId),
      getAlerts(orgId),
      getReports(orgId),
    ]);

    let userProfile = null;
    let notificationSettings = null;

    if (db) {
      const user = await db.query.users.findFirst({
        where: eq(schema.users.id, session.user.id),
        columns: {
          id: true,
          email: true,
          name: true,
          role: true,
          emailVerified: true,
          createdAt: true,
        },
      });

      const settings = await db.query.userNotificationSettings.findFirst({
        where: eq(schema.userNotificationSettings.userId, session.user.id),
      });

      const org = await db.query.organizations.findFirst({
        where: eq(schema.organizations.id, orgId),
        columns: { id: true, name: true, tier: true, industry: true },
      });

      userProfile = { ...user, organization: org };
      notificationSettings = settings;
    }

    return NextResponse.json({
      success: true,
      data: {
        exportedAt: new Date().toISOString(),
        user: userProfile,
        notificationSettings,
        competitors,
        changes,
        alerts,
        reports,
      },
    });
  } catch (error) {
    console.error("GET /api/account/export error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to export account data" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = await request.json().catch(() => ({}));
    if (body.confirm !== "DELETE MY ACCOUNT") {
      return NextResponse.json(
        {
          success: false,
          error: 'Please confirm deletion by sending { "confirm": "DELETE MY ACCOUNT" }',
        },
        { status: 400 },
      );
    }

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database unavailable" },
        { status: 503 },
      );
    }

    const userId = session.user.id;
    const orgId = session.user.orgId;

    // Check if user is the only admin in the org
    const orgUsers = await db.query.users.findMany({
      where: eq(schema.users.orgId, orgId),
      columns: { id: true, role: true },
    });

    const isOnlyUser = orgUsers.length === 1;

    if (isOnlyUser) {
      // Delete entire organization (cascades to all data)
      await db
        .delete(schema.organizations)
        .where(eq(schema.organizations.id, orgId));
    } else {
      // Delete only this user
      await db.delete(schema.users).where(eq(schema.users.id, userId));
    }

    const response = NextResponse.json({
      success: true,
      message: "Account deleted successfully",
    });

    // Clear session cookie
    response.cookies.set({
      name: "competitor_radar_session",
      value: "",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });

    return response;
  } catch (error) {
    console.error("DELETE /api/account/export error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete account" },
      { status: 500 },
    );
  }
}
