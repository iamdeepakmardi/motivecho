import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY",
    );
  }

  const isProduction =
    typeof window !== "undefined" &&
    window.location.hostname.endsWith("motivecho.com");

  return createBrowserClient(url, key, {
    cookieOptions: {
      domain: isProduction ? ".motivecho.com" : undefined,
      path: "/",
      sameSite: "lax",
      secure: isProduction,
    },
  });
}
