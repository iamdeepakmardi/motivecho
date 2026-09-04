import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME } from "./lib/auth/session";

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = request.headers.get("host") || request.nextUrl.host || "";
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME);

  let session = null;
  if (sessionCookie?.value) {
    session = await verifySessionToken(sessionCookie.value);
  }

  // Detect admin subdomain (e.g. admin.competitorradar.io, admin.localhost:3000, admin.localhost)
  const isAdminSubdomain =
    host.startsWith("admin.") ||
    host.startsWith("admin-") ||
    request.headers.get("x-subdomain") === "admin";

  const isAuthRoute =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password";

  // ---------------------------------------------------------------------------
  // Case A: Request is on the Admin Subdomain (e.g. admin.competitorradar.io)
  // ---------------------------------------------------------------------------
  if (isAdminSubdomain) {
    // 1. If unauthenticated, redirect to login on the main app
    if (!session) {
      const mainHost = host.replace(/^admin\./, "");
      const protocol = request.nextUrl.protocol || "http:";
      const redirectTarget = `${protocol}//${host}${pathname}${search}`;
      const loginUrl = new URL(`${protocol}//${mainHost}/login`);
      loginUrl.searchParams.set("redirect", redirectTarget);
      return NextResponse.redirect(loginUrl);
    }

    // 2. If authenticated but NOT a platform superadmin, redirect to main user app
    const superAdminEmails = (
      process.env.SUPERADMIN_EMAILS ||
      process.env.ADMIN_EMAILS ||
      "deepak@iamdeepakmardi.xyz"
    )
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    const isPlatformAdmin =
      superAdminEmails.includes((session.email || "").toLowerCase()) ||
      (process.env.NODE_ENV !== "production" &&
        !process.env.SUPERADMIN_EMAILS &&
        session.role === "admin");

    if (!isPlatformAdmin) {
      const mainHost = host.replace(/^admin\./, "");
      const protocol = request.nextUrl.protocol || "http:";
      return NextResponse.redirect(
        new URL(`${protocol}//${mainHost}/app/overview`),
      );
    }

    // 3. Admin user navigating root on admin subdomain -> rewrite to /admin
    if (pathname === "/" || pathname === "") {
      const url = request.nextUrl.clone();
      url.pathname = "/admin";
      return NextResponse.rewrite(url);
    }

    // 4. Admin user navigating clean paths like /users, /vault, /monitoring, /ops, /audit
    const adminDirectRoutes = [
      "/users",
      "/monitoring",
      "/settings",
      "/vault",
      "/billing",
      "/tiering",
      "/competitors",
      "/ops",
      "/audit",
    ];
    if (
      adminDirectRoutes.some(
        (route) => pathname === route || pathname.startsWith(`${route}/`),
      )
    ) {
      const url = request.nextUrl.clone();
      url.pathname = `/admin${pathname}`;
      return NextResponse.rewrite(url);
    }

    // 5. If user tries to access /app/* on admin subdomain, redirect to main domain
    if (pathname.startsWith("/app")) {
      const mainHost = host.replace(/^admin\./, "");
      const protocol = request.nextUrl.protocol || "http:";
      return NextResponse.redirect(
        new URL(`${protocol}//${mainHost}${pathname}${search}`),
      );
    }

    return NextResponse.next();
  }

  // ---------------------------------------------------------------------------
  // Case B: Request is on the Main Domain (e.g. competitorradar.io / localhost:3000)
  // ---------------------------------------------------------------------------

  // 1. If user navigates to /admin/* on the main domain, redirect to the Admin Subdomain
  if (pathname.startsWith("/admin")) {
    const isLocalOrDev =
      host.includes("localhost") ||
      host.includes("127.0.0.1") ||
      host.includes("workers.dev") ||
      process.env.NODE_ENV !== "production";

    if (isLocalOrDev) {
      if (!session) {
        const redirectUrl = new URL("/login", request.url);
        redirectUrl.searchParams.set("redirect", `${pathname}${search}`);
        return NextResponse.redirect(redirectUrl);
      }
      return NextResponse.next();
    }

    const adminHost = `admin.${host}`;
    const protocol = request.nextUrl.protocol || "http:";
    return NextResponse.redirect(
      new URL(`${protocol}//${adminHost}${pathname}${search}`),
    );
  }

  const isProtectedAppRoute = pathname.startsWith("/app");

  // 2. Unauthenticated user trying to access /app/*
  if (isProtectedAppRoute && !session) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("redirect", `${pathname}${search}`);
    return NextResponse.redirect(redirectUrl);
  }

  // 3. Authenticated user visiting auth pages (/login, /signup)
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
    "/((?!_next/static|_next/image|favicon.ico|api|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
  ],
};
