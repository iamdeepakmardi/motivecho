import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next") ?? "/app/overview";
  const authError = requestUrl.searchParams.get("error");
  const errorDescription = requestUrl.searchParams.get("error_description");

  // Determine redirect origin safely for local dev, Vercel deployments, or custom domain
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  let redirectOrigin = requestUrl.origin;

  if (process.env.NODE_ENV !== "development" && forwardedHost) {
    redirectOrigin = `${forwardedProto}://${forwardedHost}`;
  } else if (process.env.NEXT_PUBLIC_APP_URL) {
    redirectOrigin = process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  }

  // If Supabase OAuth returned an error parameter
  if (authError) {
    const message = errorDescription || authError;
    return NextResponse.redirect(
      `${redirectOrigin}/login?error=${encodeURIComponent(message)}`
    );
  }

  if (code) {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && user) {
      const userEmail = user.email || "";
      const fullName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.user_metadata?.user_name ||
        null;

      try {
        await prisma.user.upsert({
          where: { id: user.id },
          update: {
            email: userEmail,
            ...(fullName ? { name: fullName } : {}),
          },
          create: {
            id: user.id,
            email: userEmail,
            name: fullName,
            plan: "free",
          },
        });
      } catch (dbError) {
        console.error("[Auth Callback] Failed to upsert user profile in Prisma:", dbError);
      }

      // If user has 0 tracked domains and no specific next destination was requested, guide them to onboarding
      let trackedCount = 0;
      try {
        trackedCount = await prisma.trackedDomain.count({
          where: { userId: user.id, removedAt: null },
        });
      } catch (countErr) {
        console.error("[Auth Callback] Error checking tracked domains:", countErr);
      }

      const destination =
        next === "/app/overview" && trackedCount === 0 ? "/onboarding" : next;

      return NextResponse.redirect(`${redirectOrigin}${destination}`);
    }
  }

  // Return user to login if code exchange failed
  return NextResponse.redirect(`${redirectOrigin}/login?error=auth_callback_failed`);
}
