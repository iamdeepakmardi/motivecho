import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { getServerSession } from "@/lib/auth/server";
import { createCompetitor } from "@/lib/services/competitors";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { MemoryCache } from "@/lib/cache/memory-cache";
import { safeWaitUntil } from "@/lib/edge/wait-until";

const onboardingSchema = z.object({
  companyName: z.string().optional(),
  industry: z.string().optional(),
  primaryDomain: z.string().optional(),
  competitors: z
    .array(
      z.object({
        name: z.string().min(1),
        domain: z.string().min(2),
      }),
    )
    .optional()
    .default([]),
  skipped: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (session.user.role === "viewer") {
      return NextResponse.json(
        { success: false, error: "Read-only access" },
        { status: 403 },
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid input",
        },
        { status: 400 },
      );
    }

    const { companyName, industry, competitors } = parsed.data;
    const orgId = session.user.orgId || "demo-org";
    const resolvedCompanyName =
      (companyName && companyName.trim()) ||
      `${session.user.name || "My"}'s Workspace`;
    const resolvedIndustry = (industry && industry.trim()) || "Technology";

    // 1. Update/Upsert organization profile via Supabase PostgREST (primary edge persistence)
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        const { error: sbErr } = await supabase.from("organizations").upsert(
          {
            id: orgId,
            name: resolvedCompanyName,
            industry: resolvedIndustry,
            onboarding_completed: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" },
        );

        if (sbErr) {
          console.warn(
            "[Onboarding] Supabase organization upsert warning:",
            sbErr,
          );
        }
      } catch (err) {
        console.warn("[Onboarding] Supabase update notice:", err);
      }
    }

    // 2. Also ensure direct Drizzle is updated to keep both data layers in sync
    if (db) {
      try {
        await db
          .insert(schema.organizations)
          .values({
            id: orgId,
            name: resolvedCompanyName,
            industry: resolvedIndustry,
            onboardingCompleted: true,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: schema.organizations.id,
            set: {
              name: resolvedCompanyName,
              industry: resolvedIndustry,
              onboardingCompleted: true,
              updatedAt: new Date(),
            },
          });
      } catch (dbErr) {
        console.warn("[Onboarding] Drizzle organization update notice:", dbErr);
      }
    }

    // 3. Invalidate MemoryCache so subsequent auth/me queries immediately see onboarding completed
    MemoryCache.invalidateTag(`user:${session.user.id}`);
    MemoryCache.invalidateKey(`auth_me:${session.user.id}`);
    MemoryCache.invalidateTag(`org:${orgId}`);

    // 4. Add selected competitors
    const createdCompetitors = [];
    for (const comp of competitors) {
      const domain = comp.domain
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "")
        .toLowerCase();

      try {
        const created = await createCompetitor(
          {
            name: comp.name,
            domain,
            industry: resolvedIndustry,
            monitoringFrequency: "daily",
          },
          orgId,
        );
        createdCompetitors.push(created);
      } catch (compErr) {
        console.warn(
          "[Onboarding] Failed creating competitor:",
          comp.name,
          compErr,
        );
      }
    }

    // 5. Trigger immediate baseline crawl / screenshot capture & sitemap discovery for newly created competitors
    if (createdCompetitors.length > 0) {
      const crawlPromises = createdCompetitors.map(async (comp) => {
        try {
          const { runCompetitorCrawl, triggerBackgroundDiscovery } =
            await import("@/lib/services/crawler/engine");

          // Step A: Baseline homepage crawl & screenshot
          await runCompetitorCrawl({
            competitorId: comp.id,
            competitorName: comp.name,
            domain: comp.domain,
            url: `https://${comp.domain}`,
            pageType: "homepage",
            path: "/",
            forceScreenshot: true,
          });

          // Step B: Discover sitemap.xml, robots.txt, and high-value routes
          await triggerBackgroundDiscovery(
            comp.id,
            comp.domain,
            comp.name,
          );
        } catch (crawlErr) {
          console.warn(
            `[Onboarding] Background baseline crawl/discovery notice for ${comp.domain}:`,
            crawlErr,
          );
        }
      });

      const allCrawls = Promise.all(crawlPromises);
      // Wait up to 8s for the initial crawl/screenshot so the UI immediately has data on arrival
      await Promise.race([
        allCrawls,
        new Promise((resolve) => setTimeout(resolve, 8000)),
      ]);

      safeWaitUntil(allCrawls, `onboarding-crawls-${orgId}`, 60000);
    }

    return NextResponse.json(
      {
        success: true,
        message: "Onboarding completed",
        data: {
          competitors: createdCompetitors,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      },
    );
  } catch (error: any) {
    console.error(
      "POST /api/onboarding error:",
      error?.message,
      "cause:",
      error?.cause,
    );
    return NextResponse.json(
      { success: false, error: "Failed to complete onboarding" },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const orgId = session.user.orgId || "demo-org";

    if (orgId === "platform-superadmin-org") {
      return NextResponse.json(
        {
          success: true,
          data: {
            onboardingCompleted: true,
            companyName: "Platform Governance",
            industry: "Technology",
          },
        },
        {
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate",
          },
        },
      );
    }

    // 1. Try Supabase PostgREST
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        const { data: org, error } = await supabase
          .from("organizations")
          .select("onboarding_completed, name, industry")
          .eq("id", orgId)
          .maybeSingle();

        if (!error && org) {
          return NextResponse.json(
            {
              success: true,
              data: {
                onboardingCompleted: org.onboarding_completed ?? false,
                companyName: org.name,
                industry: org.industry,
              },
            },
            {
              headers: {
                "Cache-Control": "no-store, no-cache, must-revalidate",
              },
            },
          );
        }
      } catch (sbErr) {
        console.warn("[GET /api/onboarding] Supabase fetch fallback:", sbErr);
      }
    }

    // 2. Try Drizzle
    if (db) {
      try {
        const org = await db.query.organizations.findFirst({
          where: eq(schema.organizations.id, orgId),
          columns: { onboardingCompleted: true, name: true, industry: true },
        });

        if (org) {
          return NextResponse.json(
            {
              success: true,
              data: {
                onboardingCompleted: org.onboardingCompleted ?? false,
                companyName: org.name,
                industry: org.industry,
              },
            },
            {
              headers: {
                "Cache-Control": "no-store, no-cache, must-revalidate",
              },
            },
          );
        }
      } catch (dbErr) {
        console.warn("[GET /api/onboarding] Drizzle fetch fallback:", dbErr);
      }
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          onboardingCompleted: false,
          companyName: undefined,
          industry: undefined,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      },
    );
  } catch (error) {
    console.error("GET /api/onboarding error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch onboarding status" },
      { status: 500 },
    );
  }
}
