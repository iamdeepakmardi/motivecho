import { NextResponse } from "next/server";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq } from "drizzle-orm";
import { getServerSession } from "@/lib/auth/server";
import { MemoryCache } from "@/lib/cache/memory-cache";
import { internalErrorResponse } from "@/lib/api/error";
import { z } from "zod";

export const dynamic = "force-dynamic";

const patchSettingsSchema = z.object({
  highImpactEmail: z.boolean().optional(),
  weeklyDigestEmail: z.boolean().optional(),
  competitorAddedEmail: z.boolean().optional(),
  slackWebhookUrl: z.string().max(2048).nullable().optional(),
  discordWebhookUrl: z.string().max(2048).nullable().optional(),
});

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
    return internalErrorResponse(error, "Failed to fetch settings");
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const rawBody = await request.json().catch(() => ({}));
    const parseRes = patchSettingsSchema.safeParse(rawBody);
    if (!parseRes.success) {
      return NextResponse.json(
        { success: false, error: parseRes.error.issues[0]?.message || "Invalid settings data" },
        { status: 400 },
      );
    }
    const body = parseRes.data;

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
    return internalErrorResponse(error, "Failed to save settings");
  }
}
