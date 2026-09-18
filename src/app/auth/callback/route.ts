import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/app/overview";

  if (code) {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && user) {
      // Ensure user exists in Prisma
      await prisma.user.upsert({
        where: { id: user.id },
        update: {
          email: user.email || "",
          name: user.user_metadata?.full_name || user.user_metadata?.name || null,
        },
        create: {
          id: user.id,
          email: user.email || "",
          name: user.user_metadata?.full_name || user.user_metadata?.name || null,
          plan: "free",
        },
      });

      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Return user to login if code exchange failed
  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
