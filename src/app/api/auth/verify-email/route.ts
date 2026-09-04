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

    let user: any = null;

    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from("users")
          .select("*")
          .eq("email_verification_token", token)
          .gt("email_verification_expires", new Date().toISOString())
          .maybeSingle();

        if (!error && data) {
          user = {
            id: data.id,
            orgId: data.org_id,
            email: data.email,
            name: data.name,
            role: data.role,
          };

          await supabase
            .from("users")
            .update({
              email_verified: true,
              email_verification_token: null,
              email_verification_expires: null,
            })
            .eq("id", data.id);
        }
      } catch (sbErr) {
        console.warn("[VerifyEmail] Supabase check notice:", sbErr);
      }
    }

    if (!user && db) {
      const { withDbTimeout } = await import("@/lib/db");
      const dbUser = await withDbTimeout(
        db.query.users.findFirst({
          where: and(
            eq(schema.users.emailVerificationToken, token),
            gt(schema.users.emailVerificationExpires, new Date()),
          ),
        }),
        1500,
        null,
      );

      if (dbUser) {
        user = {
          id: dbUser.id,
          orgId: dbUser.orgId,
          email: dbUser.email,
          name: dbUser.name,
          role: dbUser.role,
        };

        await withDbTimeout(
          db
            .update(schema.users)
            .set({
              emailVerified: true,
              emailVerificationToken: null,
              emailVerificationExpires: null,
            })
            .where(eq(schema.users.id, dbUser.id)),
          1500,
          null,
        );
      }
    }

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Invalid or expired verification token" },
        { status: 400 },
      );
    }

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
