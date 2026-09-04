import { NextResponse } from "next/server";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq } from "drizzle-orm";
import { getServerSession } from "@/lib/auth/server";
import { MemoryCache } from "@/lib/cache/memory-cache";

export interface NotificationSettings {
  highImpactEmail: boolean;
  weeklyDigestEmail: boolean;
  competitorAddedEmail: boolean;
  slackWebhookUrl?: string | null;
  discordWebhookUrl?: string | null;
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const cacheKey = `user_settings:${userId}`;

    const settingsData = await MemoryCache.getOrSet(
      cacheKey,
      async () => {
        if (db) {
          try {
            const record = await withDbTimeout(
              db.query.userNotificationSettings.findFirst({
                where: eq(schema.userNotificationSettings.userId, userId),
              }),
              2500,
              null,
            );

            if (record) {
              return {
                highImpactEmail: record.highImpactEmail,
                weeklyDigestEmail: record.weeklyDigestEmail,
                competitorAddedEmail: record.competitorAddedEmail,
                slackWebhookUrl: record.slackWebhookUrl || "",
                discordWebhookUrl: record.discordWebhookUrl || "",
              } satisfies NotificationSettings;
            }
          } catch (err) {
            console.warn("[Settings] DB query notice:", err);
          }
        }

        // Return defaults if no record exists yet
        return {
          highImpactEmail: true,
          weeklyDigestEmail: true,
          competitorAddedEmail: false,
          slackWebhookUrl: "",
          discordWebhookUrl: "",
        } satisfies NotificationSettings;
      },
      60, // 60s TTL
      [`user_settings:${userId}`],
    );

    return NextResponse.json({
      success: true,
      data: settingsData,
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
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = (await request.json().catch(() => ({}))) as Partial<NotificationSettings>;

    const patch: Partial<typeof schema.userNotificationSettings.$inferInsert> = {
      ...(body.highImpactEmail !== undefined && {
        highImpactEmail: body.highImpactEmail,
      }),
      ...(body.weeklyDigestEmail !== undefined && {
        weeklyDigestEmail: body.weeklyDigestEmail,
      }),
      ...(body.competitorAddedEmail !== undefined && {
        competitorAddedEmail: body.competitorAddedEmail,
      }),
      ...(body.slackWebhookUrl !== undefined && {
        slackWebhookUrl: body.slackWebhookUrl,
      }),
      ...(body.discordWebhookUrl !== undefined && {
        discordWebhookUrl: body.discordWebhookUrl,
      }),
      updatedAt: new Date(),
    };

    if (db) {
      try {
        const existing = await db.query.userNotificationSettings.findFirst({
          where: eq(schema.userNotificationSettings.userId, userId),
        });

        if (existing) {
          await db
            .update(schema.userNotificationSettings)
            .set(patch)
            .where(eq(schema.userNotificationSettings.userId, userId));
        } else {
          await db.insert(schema.userNotificationSettings).values({
            userId,
            highImpactEmail: body.highImpactEmail ?? true,
            weeklyDigestEmail: body.weeklyDigestEmail ?? true,
            competitorAddedEmail: body.competitorAddedEmail ?? false,
            slackWebhookUrl: body.slackWebhookUrl || null,
            discordWebhookUrl: body.discordWebhookUrl || null,
            updatedAt: new Date(),
          });
        }
      } catch (dbErr) {
        console.warn("Settings DB upsert failed:", dbErr);
      }
    }

    MemoryCache.invalidateTag(`user_settings:${userId}`);

    return NextResponse.json({ success: true, message: "Settings saved." });
  } catch (error) {
    console.error("PATCH /api/settings error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to save settings" },
      { status: 500 },
    );
  }
}
