import { NextRequest, NextResponse } from "next/server";
import { verifyUnsubscribeToken } from "@/lib/services/email/resend";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

/**
 * Public, unauthenticated unsubscribe handler complying with CAN-SPAM, GDPR, and RFC 8058.
 * Supports both GET and POST requests.
 */
async function handleUnsubscribe(email: string) {
  if (!db) return { success: true, count: 0 };

  // Find user by email
  const user = await db.query.users.findFirst({
    where: eq(schema.users.email, email.toLowerCase().trim()),
    columns: { id: true, email: true },
  });

  if (!user) {
    return { success: true, count: 0, notFound: true };
  }

  // Turn off automated marketing / intelligence emails
  await db
    .update(schema.userNotificationSettings)
    .set({
      highImpactEmail: false,
      weeklyDigestEmail: false,
      updatedAt: new Date(),
    })
    .where(eq(schema.userNotificationSettings.userId, user.id));

  return { success: true, count: 1 };
}

export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    let token = searchParams.get("token");

    // Also check body if token was passed as JSON
    if (!token) {
      const body = await request.json().catch(() => ({}));
      token = body?.token || null;
    }

    if (!token) {
      return NextResponse.json(
        { success: false, error: "Unsubscribe token required" },
        { status: 400 },
      );
    }

    const email = verifyUnsubscribeToken(token);
    if (!email) {
      return NextResponse.json(
        { success: false, error: "Invalid or expired unsubscribe token" },
        { status: 400 },
      );
    }

    await handleUnsubscribe(email);

    return NextResponse.json({
      success: true,
      message: "You have been unsubscribed from all automated notifications.",
      email,
    });
  } catch (error) {
    return internalErrorResponse(
      error,
      "Failed to process unsubscribe request",
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token");

    if (!token) {
      return NextResponse.json(
        { success: false, error: "Token required" },
        { status: 400 },
      );
    }

    const email = verifyUnsubscribeToken(token);
    if (!email) {
      return NextResponse.json(
        { success: false, error: "Invalid token" },
        { status: 400 },
      );
    }

    await handleUnsubscribe(email);

    return NextResponse.json({
      success: true,
      message: "Unsubscribed successfully",
      email,
    });
  } catch (error) {
    return internalErrorResponse(
      error,
      "Failed to process unsubscribe request",
    );
  }
}
