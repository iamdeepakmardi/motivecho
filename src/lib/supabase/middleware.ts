import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  // Canonicalize www.motivecho.com -> motivecho.com so auth cookies and sessions never split
  const host = request.headers.get("host") || "";
  if (host.startsWith("www.motivecho.com")) {
    const canonicalUrl = request.nextUrl.clone();
    canonicalUrl.hostname = "motivecho.com";
    return NextResponse.redirect(canonicalUrl, 301);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);

  let supabaseResponse = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  // Check if incoming request has OAuth/OTP callback parameters on a non-callback route
  // (e.g. when Supabase falls back to Site URL "/" or user lands on another page with auth code)
  const hasAuthCode =
    request.nextUrl.searchParams.has("code") ||
    request.nextUrl.searchParams.has("token_hash");

  if (hasAuthCode && !request.nextUrl.pathname.startsWith("/auth/callback")) {
    const callbackUrl = request.nextUrl.clone();
    callbackUrl.pathname = "/auth/callback";
    const redirectResponse = NextResponse.redirect(callbackUrl);
    request.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie.name, cookie.value, cookie);
    });
    return redirectResponse;
  }

  const hasAuthError =
    request.nextUrl.searchParams.has("error") ||
    request.nextUrl.searchParams.has("error_description");

  if (
    hasAuthError &&
    !request.nextUrl.pathname.startsWith("/login") &&
    !request.nextUrl.pathname.startsWith("/auth/callback")
  ) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    return NextResponse.redirect(loginUrl);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return supabaseResponse;
  }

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
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{ name: string; value: string; options?: any }>,
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({
          request: {
            headers: requestHeaders,
          },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, {
            ...options,
            domain: isProduction ? ".motivecho.com" : undefined,
          }),
        );
      },
    },
  });

  const isAuthRoute =
    request.nextUrl.pathname.startsWith("/login") ||
    request.nextUrl.pathname.startsWith("/signup") ||
    request.nextUrl.pathname.startsWith("/forgot-password") ||
    request.nextUrl.pathname.startsWith("/reset-password");

  const isAppRoute =
    request.nextUrl.pathname.startsWith("/app") ||
    request.nextUrl.pathname.startsWith("/onboarding");

  if (!isAuthRoute && !isAppRoute) {
    return supabaseResponse;
  }

  // Retrieve user session from Supabase
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isAppRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("redirectTo", request.nextUrl.pathname);
    const redirectResponse = NextResponse.redirect(redirectUrl);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie.name, cookie.value, cookie);
    });
    return redirectResponse;
  }

  if (user && isAuthRoute) {
    const redirectUrl = request.nextUrl.clone();
    const redirectTo = request.nextUrl.searchParams.get("redirectTo");
    const isSafeRedirect =
      redirectTo &&
      redirectTo.startsWith("/") &&
      !redirectTo.startsWith("/login") &&
      !redirectTo.startsWith("/signup") &&
      !redirectTo.startsWith("/forgot-password") &&
      !redirectTo.startsWith("/reset-password");

    redirectUrl.pathname = isSafeRedirect ? redirectTo : "/app/overview";
    redirectUrl.searchParams.delete("redirectTo");
    redirectUrl.searchParams.delete("error");
    redirectUrl.searchParams.delete("error_description");
    const redirectResponse = NextResponse.redirect(redirectUrl);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie.name, cookie.value, cookie);
    });
    return redirectResponse;
  }

  return supabaseResponse;
}
