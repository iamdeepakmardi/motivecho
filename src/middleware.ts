import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME } from "./lib/auth/session";

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME);

  let session = null;
  if (sessionCookie?.value) {
    session = await verifySessionToken(sessionCookie.value);
  }

  const isProtectedAppRoute = pathname.startsWith("/app");
  const isAdminRoute = pathname.startsWith("/admin");
  const isAuthRoute =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password";

  // 1. Unauthenticated trying to access protected route (/app or /admin)
  if ((isProtectedAppRoute || isAdminRoute) && !session) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("redirect", `${pathname}${search}`);
    return NextResponse.redirect(redirectUrl);
  }

  // 2. Non-admin trying to access /admin routes
  if (isAdminRoute && session && session.role !== "admin") {
    return NextResponse.redirect(new URL("/app/overview", request.url));
  }

  // 3. Authenticated user visiting /login or /signup
  if (isAuthRoute && session) {
    return NextResponse.redirect(new URL("/app/overview", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - images, robots.txt, sitemap.xml, public assets
     * - API routes (/api/*) — handled by internal auth checks
     */
    "/app/:path*",
    "/admin/:path*",
    "/login",
    "/signup",
    "/forgot-password",
  ],
};
