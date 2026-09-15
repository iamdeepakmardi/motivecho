import { NextResponse } from "next/server";
import { getCompetitors, createCompetitor } from "@/lib/services/competitors";
import { getServerSession } from "@/lib/auth/server";
import { enforceRateLimit } from "@/lib/security/rate-limiter";
import { isForbiddenHost, normalizeDomain } from "@/lib/utils/url-validator";
import { db, schema } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { safeWaitUntil } from "@/lib/edge/wait-until";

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
    console.error("GET /api/competitors error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch competitors" },
      { status: 500 },
    );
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

    const body = await request.json().catch(() => ({}));
    if (!body.name || !body.domain || !body.industry) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing required fields (name, domain, industry)",
        },
        { status: 400 },
      );
    }

    const cleanDomain = normalizeDomain(body.domain);

    if (isForbiddenHost(cleanDomain)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid domain. Private or restricted addresses are blocked.",
        },
        { status: 400 },
      );
    }

    // Check for duplicate competitor domain within workspace
    try {
      const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
      if (supabase) {
        const { data: duplicate } = await supabase
          .from("competitors")
          .select("id, name")
          .eq("org_id", orgId)
          .eq("domain", cleanDomain)
          .maybeSingle();

        if (duplicate) {
          return NextResponse.json(
            {
              success: false,
              code: "DUPLICATE_COMPETITOR",
              error: `You are already tracking "${duplicate.name}" (${cleanDomain}) in your workspace.`,
            },
            { status: 409 },
          );
        }
      } else if (db) {
        const duplicate = await db.query.competitors.findFirst({
          where: and(
            eq(schema.competitors.orgId, orgId),
            eq(schema.competitors.domain, cleanDomain),
          ),
        });

        if (duplicate) {
          return NextResponse.json(
            {
              success: false,
              code: "DUPLICATE_COMPETITOR",
              error: `You are already tracking "${duplicate.name}" (${cleanDomain}) in your workspace.`,
            },
            { status: 409 },
          );
        }
      }
    } catch (dupErr) {
      console.warn("[POST /api/competitors] Duplicate check warning:", dupErr);
    }

    // Enforce tier and plan limits
    try {
      let tier = "pro";
      let existingCount = 0;

      const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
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
      const maxAllowed = isPro ? 15 : 3;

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

    const competitor = await createCompetitor(
      {
        name: body.name.trim(),
        domain: cleanDomain,
        industry: body.industry.trim(),
        monitoringFrequency: body.monitoringFrequency || "daily",
      },
      orgId,
    );

    // Asynchronously trigger initial baseline crawl (pinned with Cloudflare waitUntil to avoid isolate freeze)
    const baselineCrawlPromise = (async () => {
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
          "[POST /api/competitors] Background baseline crawl notice:",
          crawlErr,
        );
      }
    })();

    safeWaitUntil(baselineCrawlPromise, `baseline-crawl-${competitor.id}`, 25000);

    // Allow fast screenshot captures to complete before returning response
    await Promise.race([
      baselineCrawlPromise,
      new Promise((resolve) => setTimeout(resolve, 3500)),
    ]);

    return NextResponse.json(
      { success: true, data: competitor },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/competitors error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create competitor" },
      { status: 500 },
    );
  }
}
