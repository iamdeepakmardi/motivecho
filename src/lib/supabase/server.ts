import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

export async function createClient() {
  const cookieStore = await cookies();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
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
          },
        });
      }

      return user;
    } catch (err) {
      console.error("[getUserProfile] Error fetching/creating user profile:", err);
      return {
        id: userId,
        email: email || `${userId}@user.motivecho.internal`,
        name: name || null,
        plan: "free",
        subscriptionStatus: "none",
        dodoCustomerId: null,
        dodoSubscriptionId: null,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        webhookUrl: null,
        emailAlertsEnabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }
  }
);
