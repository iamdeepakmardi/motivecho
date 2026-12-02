import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const PRIMARY_HOSTS = new Set([
  "motivecho.com",
  "www.motivecho.com",
  "localhost:3000",
  "localhost",
]);

export async function middleware(request: NextRequest) {
  const host = request.headers.get("host")?.split(":")[0]?.toLowerCase();
  const rawHost = request.headers.get("host")?.toLowerCase() || "";

  if (
    host &&
    !PRIMARY_HOSTS.has(rawHost) &&
    !PRIMARY_HOSTS.has(host) &&
    !host.endsWith(".vercel.app")
  ) {
    const url = request.nextUrl.clone();
    url.pathname = `/c/_domain/${host}${url.pathname === "/" ? "" : url.pathname}`;
    return NextResponse.rewrite(url);
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - monitoring (Sentry tunnel)
     * - images, robots, sitemap, etc.
     */
    "/((?!_next/static|_next/image|favicon.ico|monitoring|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
