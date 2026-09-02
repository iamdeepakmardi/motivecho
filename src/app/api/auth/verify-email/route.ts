import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, and, gt } from "drizzle-orm";
import {
  createSessionToken,
  getSessionCookieOptions,
} from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const token = body.token as string | undefined;

    if (!token) {
      return NextResponse.json(
        { success: false, error: "Verification token is required" },
        { status: 400 },
      );
    }

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database unavailable" },
        { status: 503 },
      );
    }

    const user = await db.query.users.findFirst({
      where: and(
        eq(schema.users.emailVerificationToken, token),
        gt(schema.users.emailVerificationExpires, new Date()),
      ),
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Invalid or expired verification token" },
        { status: 400 },
      );
    }

    await db
      .update(schema.users)
      .set({
        emailVerified: true,
        emailVerificationToken: null,
        emailVerificationExpires: null,
      })
      .where(eq(schema.users.id, user.id));

    const sessionUser = {
      id: user.id,
      orgId: user.orgId || "",
      email: user.email,
      name: user.name,
      role: (user.role as "admin" | "user" | "viewer") || "user",
    };

    const sessionToken = await createSessionToken(sessionUser);
    const cookieOptions = getSessionCookieOptions();

    const response = NextResponse.json({
      success: true,
      message: "Email verified successfully",
      user: sessionUser,
    });

    response.cookies.set({ ...cookieOptions, value: sessionToken });
    return response;
  } catch (error) {
    console.error("POST /api/auth/verify-email error:", error);
    return NextResponse.json(
      { success: false, error: "Verification failed" },
      { status: 500 },
    );
  }
}
