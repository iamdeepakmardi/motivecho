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

  // Detect admin subdomain (e.g. admin.motivecho.com, admin.localhost:3000, admin.localhost)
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
  // Case A: Request is on the Admin Subdomain (e.g. admin.motivecho.com)
  // ---------------------------------------------------------------------------
  const configuredEmails = [
    process.env.SUPERADMIN_EMAIL,
    process.env.SUPERADMIN_EMAILS,
    process.env.ADMIN_EMAILS,
  ]
    .filter(Boolean)
    .join(",");

  const superAdminEmails = configuredEmails
    ? configuredEmails
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    : [];

  const isPlatformAdmin = session
    ? (superAdminEmails.length > 0 &&
        superAdminEmails.includes((session.email || "").toLowerCase())) ||
      (process.env.NODE_ENV !== "production" &&
        !process.env.SUPERADMIN_EMAILS &&
        !process.env.SUPERADMIN_EMAIL &&
        session.role === "admin")
    : false;

  // ---------------------------------------------------------------------------
  // Case A: Request is on the Admin Subdomain (e.g. admin.motivecho.com)
  // ---------------------------------------------------------------------------
  if (isAdminSubdomain) {
    // 1. If unauthenticated, allow /login directly on the admin subdomain or redirect to it
    if (!session) {
      if (pathname === "/login") {
        return NextResponse.next();
      }
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    // 2. If authenticated but NOT a platform superadmin, redirect to main user app
    if (!isPlatformAdmin) {
      const mainHost = host.replace(/^admin\./, "");
      const protocol = request.nextUrl.protocol || "http:";
      return NextResponse.redirect(
        new URL(`${protocol}//${mainHost}/app/overview`),
      );
    }

    // 3. Superadmin visiting /login or /signup on admin subdomain -> redirect to /admin/vault
    if (isAuthRoute) {
      return NextResponse.redirect(new URL("/admin/vault", request.url));
    }

    // 4. Admin user navigating root on admin subdomain -> rewrite to /admin
    if (pathname === "/" || pathname === "") {
      const url = request.nextUrl.clone();
      url.pathname = "/admin";
      return NextResponse.rewrite(url);
    }

    // 5. Admin user navigating clean paths on admin subdomain
    if (pathname === "/vault" || pathname.startsWith("/vault/")) {
      const url = request.nextUrl.clone();
      url.pathname = `/admin${pathname}`;
      return NextResponse.rewrite(url);
    }
    if (pathname === "/timeline" || pathname.startsWith("/timeline/")) {
      const url = request.nextUrl.clone();
      url.pathname = `/admin/vault${pathname}`;
      return NextResponse.rewrite(url);
    }
    if (pathname === "/telemetry" || pathname.startsWith("/telemetry/")) {
      const url = request.nextUrl.clone();
      url.pathname = `/admin/vault${pathname}`;
      return NextResponse.rewrite(url);
    }
    if (pathname === "/users" || pathname.startsWith("/users/")) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/vault/users";
      return NextResponse.rewrite(url);
    }
    // Legacy direct routes -> redirect to /vault
    const legacyAdminRoutes = [
      "/monitoring",
      "/settings",
      "/billing",
      "/tiering",
      "/competitors",
      "/ops",
      "/audit",
    ];
    if (
      legacyAdminRoutes.some(
        (route) => pathname === route || pathname.startsWith(`${route}/`),
      )
    ) {
      return NextResponse.redirect(new URL("/vault", request.url));
    }

    // 6. If user tries to access /app/* on admin subdomain, redirect to main domain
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
  // Case B: Request is on the Main Domain (e.g. motivecho.com / localhost:3000)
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

    const baseHost = host.replace(/^www\./, ""); // strip "www." so admin.www.motivecho.com doesn't happen
    const adminHost = `admin.${baseHost}`;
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
    const redirectParam = request.nextUrl.searchParams.get("redirect");
    if (redirectParam) {
      try {
        const targetUrl = new URL(redirectParam, request.url);
        return NextResponse.redirect(targetUrl);
      } catch {
        if (redirectParam.startsWith("/")) {
          return NextResponse.redirect(new URL(redirectParam, request.url));
        }
      }
    }

    if (isPlatformAdmin) {
      return NextResponse.redirect(new URL("/admin/vault", request.url));
    }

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
