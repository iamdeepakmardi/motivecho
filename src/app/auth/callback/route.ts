import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { type EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const token_hash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type") as EmailOtpType | null;
  const rawNext = requestUrl.searchParams.get("next");
  const authError = requestUrl.searchParams.get("error");
  const errorDescription = requestUrl.searchParams.get("error_description");

  // Determine redirect origin safely:
  // If running locally (localhost / 127.0.0.1), ALWAYS use requestUrl.origin so we don't redirect away to production!
  const isLocal =
    requestUrl.hostname === "localhost" || requestUrl.hostname === "127.0.0.1";

  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";

  let redirectOrigin = requestUrl.origin;
  if (!isLocal && forwardedHost) {
    redirectOrigin = `${forwardedProto}://${forwardedHost}`;
  } else if (!isLocal && process.env.NEXT_PUBLIC_APP_URL) {
    redirectOrigin = process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  }

  // If Supabase OAuth returned an error parameter
  if (authError) {
    const message = errorDescription || authError;
    return NextResponse.redirect(
      `${redirectOrigin}/login?error=${encodeURIComponent(message)}`,
    );
  }

  if (code || (token_hash && type)) {
    const url =
      process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!url || !key) {
      return NextResponse.redirect(
        `${redirectOrigin}/login?error=missing_supabase_keys`,
      );
    }

    const cookieStore = await cookies();
    const cookiesToForward: Array<{
      name: string;
      value: string;
      options?: any;
    }> = [];

    const isProduction = process.env.NODE_ENV === "production";

    const supabase = createServerClient(url, key, {
      cookieOptions: {
        domain: isProduction ? ".motivecho.com" : undefined,
        path: "/",
        sameSite: "lax",
        secure: isProduction,
      },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(
          cookiesToSet: Array<{ name: string; value: string; options?: any }>,
        ) {
          cookiesToSet.forEach((cookie) => {
            const mergedOptions = {
              ...cookie.options,
              domain: isProduction ? ".motivecho.com" : undefined,
            };
            try {
              cookieStore.set(cookie.name, cookie.value, mergedOptions);
            } catch {
              // Ignore in context where cookies() cannot be mutated
            }
            cookiesToForward.push({
              name: cookie.name,
              value: cookie.value,
              options: mergedOptions,
            });
          });
        },
      },
    });

    let authResultUser: any = null;
    let authResultError: any = null;

    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      authResultUser = data?.user ?? null;
      authResultError = error;
    } else if (token_hash && type) {
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash,
        type,
      });
      authResultUser = data?.user ?? null;
      authResultError = error;
    }

    if (authResultError) {
      console.error("[Auth Callback] Authentication error:", authResultError);
      return NextResponse.redirect(
        `${redirectOrigin}/login?error=${encodeURIComponent(authResultError.message)}`,
      );
    }

    if (authResultUser) {
      const user = authResultUser;
      const userEmail = user.email || "";
      const fullName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.user_metadata?.user_name ||
        null;

      try {
        const existingUserByEmail = userEmail
          ? await prisma.user.findUnique({
              where: { email: userEmail },
            })
          : null;

        if (existingUserByEmail && existingUserByEmail.id !== user.id) {
          try {
            await prisma.user.update({
              where: { email: userEmail },
              data: { id: user.id, ...(fullName ? { name: fullName } : {}) },
            });
          } catch {
            // Ignore if PK update constrained by foreign keys
          }
        } else {
          await prisma.user.upsert({
            where: { id: user.id },
            update: {
              email: userEmail || `${user.id}@user.motivecho.internal`,
              ...(fullName ? { name: fullName } : {}),
            },
            create: {
              id: user.id,
              email: userEmail || `${user.id}@user.motivecho.internal`,
              name: fullName,
              plan: "free",
              subscriptionStatus: "none",
            },
          });
        }
      } catch (dbError) {
        console.error(
          "[Auth Callback] Failed to upsert user profile in Prisma:",
          dbError,
        );
      }

      // Check if user has ever tracked any domains
      let totalEverTracked = 0;
      try {
        totalEverTracked = await prisma.trackedDomain.count({
          where: { userId: user.id },
        });
      } catch (countErr) {
        console.error(
          "[Auth Callback] Error checking tracked domains:",
          countErr,
        );
      }

      // If first time login (0 domains tracked ever), show onboarding. Else show dashboard (/app/overview).
      let safeDestination = "/app/overview";
      if (
        rawNext &&
        rawNext !== "/app/overview" &&
        rawNext.startsWith("/") &&
        !rawNext.startsWith("/login") &&
        !rawNext.startsWith("/signup")
      ) {
        safeDestination = rawNext;
      } else if (totalEverTracked === 0) {
        safeDestination = "/onboarding";
      }

      // Construct redirect response and explicitly forward all session cookies
      const response = NextResponse.redirect(
        `${redirectOrigin}${safeDestination}`,
      );
      cookiesToForward.forEach(({ name, value, options }) => {
        response.cookies.set(name, value, options);
      });

      return response;
    }
  }

  // Return user to login if code or verification parameter is missing
  return NextResponse.redirect(
    `${redirectOrigin}/login?error=auth_callback_failed`,
  );
}
