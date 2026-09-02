import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

// For now uses the default user ID. Once real auth is wired this will come from the JWT session.
const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID || "default-user";

export interface NotificationSettings {
  highImpactEmail: boolean;
  weeklyDigestEmail: boolean;
  competitorAddedEmail: boolean;
}

export async function GET() {
  try {
    if (db) {
      const record = await db.query.userNotificationSettings.findFirst({
        where: eq(schema.userNotificationSettings.userId, DEFAULT_USER_ID),
      });

      if (record) {
        return NextResponse.json({
          success: true,
          data: {
            highImpactEmail: record.highImpactEmail,
            weeklyDigestEmail: record.weeklyDigestEmail,
            competitorAddedEmail: record.competitorAddedEmail,
          } satisfies NotificationSettings,
        });
      }
    }

    // Return defaults if no record exists yet
    return NextResponse.json({
      success: true,
      data: {
        highImpactEmail: true,
        weeklyDigestEmail: true,
        competitorAddedEmail: false,
      } satisfies NotificationSettings,
    });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch settings" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as Partial<NotificationSettings>;

    const patch = {
      ...(body.highImpactEmail !== undefined && {
        highImpactEmail: body.highImpactEmail,
      }),
      ...(body.weeklyDigestEmail !== undefined && {
        weeklyDigestEmail: body.weeklyDigestEmail,
      }),
      ...(body.competitorAddedEmail !== undefined && {
        competitorAddedEmail: body.competitorAddedEmail,
      }),
      updatedAt: new Date(),
    };

    if (db) {
      try {
        // Upsert — create if not exists, update if exists
        const existing = await db.query.userNotificationSettings.findFirst({
          where: eq(schema.userNotificationSettings.userId, DEFAULT_USER_ID),
        });

        if (existing) {
          await db
            .update(schema.userNotificationSettings)
            .set(patch)
            .where(eq(schema.userNotificationSettings.userId, DEFAULT_USER_ID));
        } else {
          await db.insert(schema.userNotificationSettings).values({
            userId: DEFAULT_USER_ID,
            highImpactEmail: body.highImpactEmail ?? true,
            weeklyDigestEmail: body.weeklyDigestEmail ?? true,
            competitorAddedEmail: body.competitorAddedEmail ?? false,
            updatedAt: new Date(),
          });
        }
      } catch (dbErr) {
        console.warn("Settings DB upsert failed:", dbErr);
      }
    }

    return NextResponse.json({ success: true, message: "Settings saved." });
  } catch (error) {
    console.error("PATCH /api/settings error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to save settings" },
      { status: 500 },
    );
  }
}
