import { NextResponse } from "next/server";
import { getCompetitors, createCompetitor } from "@/lib/services/competitors";
import { getServerSession } from "@/lib/auth/server";
import { enforceRateLimit } from "@/lib/security/rate-limiter";
import { isForbiddenHost, normalizeDomain } from "@/lib/utils/url-validator";
import { db, schema } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { safeWaitUntil } from "@/lib/edge/wait-until";
import { internalErrorResponse } from "@/lib/api/error";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createCompetitorSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  domain: z.string().trim().min(1, "Domain is required").max(255),
  industry: z.string().trim().min(1, "Industry is required").max(100),
  domainType: z
    .enum(["competitor", "own", "partner", "market_signal"])
    .default("competitor"),
  monitoringFrequency: z.enum(["hourly", "daily", "weekly"]).default("daily"),
  featureCategories: z.array(z.string().trim().max(50)).optional().default([]),
});

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const orgId = session.user.orgId;
    const competitors = await getCompetitors(orgId);
    return NextResponse.json({ success: true, data: competitors });
  } catch (error) {
    return internalErrorResponse(error, "Failed to fetch competitors");
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const orgId = session.user.orgId;

    if (session.user.role === "viewer") {
      return NextResponse.json(
        { success: false, error: "Read-only access" },
        { status: 403 },
      );
    }

    // Rate limit: 20 competitor additions per hour per org
    const rl = enforceRateLimit(request, {
      limit: 20,
      windowMs: 60 * 60 * 1000,
      keyPrefix: "comp_create",
      customKey: `comp_create:${orgId}`,
    });

    if (rl.limited && rl.response) {
      return rl.response;
    }

    const rawBody = await request.json().catch(() => ({}));
    const parsed = createCompetitorSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid competitor input",
        },
        { status: 400 },
      );
    }

    const body = parsed.data;
    const {
      canonicalizeDomain,
      checkNewDomainRateLimit,
      enrollTrackedCompetitor,
    } = await import("@/lib/services/vault-domain");

    const cleanDomain = canonicalizeDomain(body.domain);

    if (!cleanDomain || isForbiddenHost(cleanDomain)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid domain. Private or restricted addresses are blocked.",
        },
        { status: 400 },
      );
    }

    // Enforce tier and plan limits
    let tier = "free";
    let frequencyCoerced = false;
    try {
      let existingCount = 0;

      const supabase = (
        await import("@/lib/supabase/admin")
      ).getSupabaseAdmin();
      if (supabase) {
        const { data: org } = await supabase
          .from("organizations")
          .select("tier")
          .eq("id", orgId)
          .maybeSingle();
        if (org?.tier) tier = org.tier;

        const { count } = await supabase
          .from("competitors")
          .select("id", { count: "exact", head: true })
          .eq("org_id", orgId);
        existingCount = count ?? 0;
      } else if (db) {
        const org = await db.query.organizations.findFirst({
          where: eq(schema.organizations.id, orgId),
          columns: { tier: true },
        });
        if (org?.tier) tier = org.tier;

        const existingCompetitors = await db.query.competitors.findMany({
          where: eq(schema.competitors.orgId, orgId),
          columns: { id: true },
        });
        existingCount = existingCompetitors.length;
      }

      const isPro = tier.toLowerCase() === "pro";
      const maxAllowed = isPro ? 25 : 2;

      if (existingCount >= maxAllowed) {
        return NextResponse.json(
          {
            success: false,
            code: "TIER_LIMIT_REACHED",
            error: `Your workspace has reached the limit of ${maxAllowed} competitors for the ${tier.toUpperCase()} plan. Upgrade your plan to track additional domains.`,
          },
          { status: 403 },
        );
      }
    } catch (tierErr) {
      console.warn("[POST /api/competitors] Tier limit check notice:", tierErr);
    }

    // Frequency guard: Free tier is limited to daily monitoring. Hourly requires Pro.
    let effectiveFrequency = body.monitoringFrequency || "daily";
    if (tier.toLowerCase() === "free" && effectiveFrequency === "hourly") {
      effectiveFrequency = "daily";
      frequencyCoerced = true;
    }

    // Enroll into Shared Vault Pool (handles deduplication, inheritance, rate limiting)
    let vaultResult;
    try {
      vaultResult = await enrollTrackedCompetitor({
        domain: cleanDomain,
        name: body.name.trim(),
        industry: body.industry.trim(),
        userId: session.user.id,
        orgId,
        userTier: tier.toLowerCase() === "pro" ? "pro" : "free",
        requestedPageTypes: ["homepage"],
        requestedFrequency: effectiveFrequency,
        customName: body.name.trim(),
      });
    } catch (enrollErr: any) {
      if (enrollErr?.code === "RATE_LIMIT_EXCEEDED" || enrollErr?.status === 429) {
        return NextResponse.json(
          {
            success: false,
            code: "RATE_LIMIT_EXCEEDED",
            error: enrollErr.message,
          },
          { status: 429 },
        );
      }
      if (enrollErr?.code === "DUPLICATE_COMPETITOR" || enrollErr?.status === 409) {
        return NextResponse.json(
          {
            success: false,
            code: "DUPLICATE_COMPETITOR",
            error: enrollErr.message,
          },
          { status: 409 },
        );
      }
      console.warn("[POST /api/competitors] Vault enrollment notice:", enrollErr);
    }

    const competitor = await createCompetitor(
      {
        name: body.name.trim(),
        domain: cleanDomain,
        industry: body.industry.trim(),
        domainType: body.domainType || "competitor",
        monitoringFrequency: effectiveFrequency,
        featureCategories: body.featureCategories,
      },
      orgId,
    );

    // If this is a newly seeded domain without existing snapshots, run baseline crawl
    const hasInheritedSnapshot =
      vaultResult && vaultResult.inheritedSnapshotsCount > 0;

    if (!hasInheritedSnapshot) {
      // Step 1: Landing page screenshot — run synchronously so the screenshot URL
      // is available immediately in the 201 response. Raced at 8s to avoid timeout.
      const landingCrawlPromise = (async () => {
        try {
          const { runCompetitorCrawl } =
            await import("@/lib/services/crawler/engine");
          await runCompetitorCrawl({
            competitorId: competitor.id,
            competitorName: competitor.name,
            domain: competitor.domain,
            url: `https://${competitor.domain}`,
            pageType: "homepage",
            path: "/",
          });
        } catch (crawlErr) {
          console.warn(
            "[POST /api/competitors] Landing page baseline crawl notice:",
            crawlErr,
          );
        }
      })();

      // Race: wait up to 8s for the landing screenshot to complete, then return.
      await Promise.race([
        landingCrawlPromise,
        new Promise((resolve) => setTimeout(resolve, 8000)),
      ]);

      // Step 2: Background discovery — robots.txt + sitemap.xml + route enumeration.
      // This runs fully in the background; the 201 is already on its way.
      const discoveryPromise = (async () => {
        try {
          const { triggerBackgroundDiscovery } =
            await import("@/lib/services/crawler/engine");
          await triggerBackgroundDiscovery(
            competitor.id,
            competitor.domain,
            competitor.name,
          );
        } catch (discErr) {
          console.warn(
            "[POST /api/competitors] Background discovery notice:",
            discErr,
          );
        }
      })();

      safeWaitUntil(discoveryPromise, `bg-discovery-${competitor.id}`, 60000);
    }

    return NextResponse.json(
      {
        success: true,
        data: competitor,
        vault: vaultResult
          ? {
              isNewDomain: vaultResult.isNewDomain,
              inheritedSnapshotsCount: vaultResult.inheritedSnapshotsCount,
              crawlStatus: vaultResult.vaultDomain.crawlStatus,
            }
          : undefined,
        ...(frequencyCoerced && {
          warning:
            "Hourly monitoring requires the Pro plan. Frequency was adjusted to daily.",
        }),
      },
      { status: 201 },
    );
  } catch (error) {
    return internalErrorResponse(error, "Failed to create competitor");
  }
}
