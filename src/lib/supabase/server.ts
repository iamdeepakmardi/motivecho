import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

export async function createClient() {
  const cookieStore = await cookies();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY",
    );
  }

  const isProduction = process.env.NODE_ENV === "production";

  return createServerClient(url, key, {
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
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, {
              ...options,
              domain: isProduction ? ".motivecho.com" : undefined,
            }),
          );
        } catch {
          // Ignore if called from Server Component
        }
      },
    },
  });
}

/**
 * Convenience helper to get the currently authenticated user session on the server.
 * Wrapped in React.cache() for per-request deduplication across layouts and pages.
 */
export const getAuthenticatedUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
});

/**
 * Cached helper to get or initialize the user's Prisma profile.
 * Deduplicated per-request across AppLayout and individual pages.
 */
export const getUserProfile = cache(
  async (userId: string, email?: string, name?: string) => {
    try {
      let user = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user && email) {
        // Check if user already exists with this email under a different id
        const existingByEmail = await prisma.user.findUnique({
          where: { email },
        });
        if (existingByEmail) {
          try {
            user = await prisma.user.update({
              where: { email },
              data: { id: userId, ...(name ? { name } : {}) },
            });
          } catch {
            user = existingByEmail;
          }
        }
      }

      if (!user) {
        const userEmail = email || `${userId}@user.motivecho.internal`;
        user = await prisma.user.upsert({
          where: { id: userId },
          update: {
            email: userEmail,
            ...(name ? { name } : {}),
          },
          create: {
            id: userId,
            email: userEmail,
            name: name || null,
            plan: "free",
            subscriptionStatus: "none",
          },
        });
      }

      return user;
    } catch (err) {
      console.error(
        "[getUserProfile Critical] Database error fetching/creating user profile:",
        err,
      );
      throw new Error(
        "Database connectivity error: Unable to load user profile. Please check database pooler status.",
      );
    }
  },
);
