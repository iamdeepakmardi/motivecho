import { NextRequest, NextResponse } from "next/server";
import { validateCompetitorUrl } from "@/lib/utils/url-validator";
import { runCompetitorCrawl } from "@/lib/services/crawler/engine";
import { getCompetitorById } from "@/lib/services/competitors";
import { getServerSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { CompetitorPage } from "@/lib/mock-data/types";
import { safeIsoStringOrNull } from "@/lib/utils";
import { recordAuditLog } from "@/lib/services/audit";
import { saveGlobalDomainPages } from "@/lib/services/vault";
import { safeWaitUntil } from "@/lib/edge/wait-until";
import { internalErrorResponse } from "@/lib/api/error";
import { z } from "zod";

export const dynamic = "force-dynamic";

const pageTypeEnum = z.enum([
  "homepage",
  "pricing",
  "features",
  "changelog",
  "docs",
  "landing-page",
  "other",
]);

const discoveredViaEnum = z.enum(["sitemap", "navigation", "manual"]);

const addPageSchema = z.object({
  routes: z
    .array(
      z.object({
        url: z.string().max(2048).optional(),
        path: z.string().max(1024).optional(),
        pageType: pageTypeEnum.optional(),
        discoveredVia: discoveredViaEnum.optional(),
      }),
    )
    .max(50)
    .optional(),
  inputUrl: z.string().trim().min(1).max(2048).optional(),
  pageType: pageTypeEnum.optional(),
  discoveredVia: discoveredViaEnum.optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { id: competitorId } = await params;

    const comp = await getCompetitorById(competitorId, session.user.orgId);
    if (!comp) {
      return NextResponse.json(
        { success: false, error: "Competitor not found" },
        { status: 404 },
      );
    }

    // 1. Supabase PostgREST (primary edge persistence)
    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    if (supabase) {
      try {
        const { data: records, error } = await supabase
          .from("competitor_pages")
          .select("*")
          .eq("competitor_id", competitorId);

        if (!error && records && records.length > 0) {
          const pageIds = records.map((r: any) => r.id);
          const latestRunByPage = new Map<
            string,
            { status: string; error?: string }
          >();

          try {
            const { data: runs } = await supabase
              .from("crawl_runs")
              .select("competitor_page_id, status, error_message, started_at")
              .in("competitor_page_id", pageIds)
              .order("started_at", { ascending: false });

            if (runs) {
              for (const run of runs) {
                if (!latestRunByPage.has(run.competitor_page_id)) {
                  latestRunByPage.set(run.competitor_page_id, {
                    status: run.status,
                    error: run.error_message || undefined,
                  });
                }
              }
            }
          } catch {}

          const pages: CompetitorPage[] = records.map((r: any) => {
            const run = latestRunByPage.get(r.id);
            return {
              id: r.id,
              competitorId: r.competitor_id,
              url: r.url,
              path: r.path,
              pageType: (r.page_type ||
                "homepage") as CompetitorPage["pageType"],
              status: (r.status || "active") as CompetitorPage["status"],
              lastHash: r.last_snapshot_hash || undefined,
              lastScreenshotUrl: r.last_screenshot_url || undefined,
              lastCrawledAt:
                safeIsoStringOrNull(r.last_crawled_at) || undefined,
              discoveredVia: (r.discovered_via ||
                "manual") as CompetitorPage["discoveredVia"],
              lastCrawlStatus: (run?.status as any) || undefined,
              lastCrawlError: run?.error || undefined,
            };
          });
          return NextResponse.json({ success: true, data: pages });
        }
      } catch (sbErr) {
        console.warn("[Pages API] Supabase query notice:", sbErr);
      }
    }

    // 2. Direct DB fallback
    if (db) {
      try {
        const records = await db.query.competitorPages.findMany({
          where: eq(schema.competitorPages.competitorId, competitorId),
        });
        if (records && records.length > 0) {
          const pageIds = records.map((r) => r.id);
          const latestRunByPage = new Map<
            string,
            { status: string; error?: string }
          >();

          try {
            const { inArray, desc } = await import("drizzle-orm");
            const runs = await db.query.crawlRuns.findMany({
              where: inArray(schema.crawlRuns.competitorPageId, pageIds),
              orderBy: [desc(schema.crawlRuns.startedAt)],
              limit: 100,
            });
            for (const run of runs) {
              if (!latestRunByPage.has(run.competitorPageId)) {
                latestRunByPage.set(run.competitorPageId, {
                  status: run.status,
                  error: run.errorMessage || undefined,
                });
              }
            }
          } catch {}

          const pages: CompetitorPage[] = records.map((r) => {
            const run = latestRunByPage.get(r.id);
            return {
              id: r.id,
              competitorId: r.competitorId,
              url: r.url,
              path: r.path,
              pageType: r.pageType as CompetitorPage["pageType"],
              status: r.status as CompetitorPage["status"],
              lastHash: r.lastSnapshotHash || undefined,
              lastScreenshotUrl: r.lastScreenshotUrl || undefined,
              lastCrawledAt: safeIsoStringOrNull(r.lastCrawledAt) || undefined,
              discoveredVia: r.discoveredVia as CompetitorPage["discoveredVia"],
              lastCrawlStatus: (run?.status as any) || undefined,
              lastCrawlError: run?.error || undefined,
            };
          });
          return NextResponse.json({ success: true, data: pages });
        }
      } catch (err) {
        console.warn("DB query for pages failed, using memory fallback:", err);
      }
    }

    return NextResponse.json({ success: true, data: [] });
  } catch (error: unknown) {
    return internalErrorResponse(error, "Failed to fetch pages");
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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
        {
          success: false,
          error: "Read-only access: viewers cannot add competitor pages",
        },
        { status: 403 },
      );
    }

    const { id: competitorId } = await params;
    const comp = await getCompetitorById(competitorId, session.user.orgId);
    if (!comp) {
      return NextResponse.json(
        { success: false, error: "Competitor not found" },
        { status: 404 },
      );
    }

    const rawBody = await request.json().catch(() => ({}));
    const parseRes = addPageSchema.safeParse(rawBody);
    if (!parseRes.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseRes.error.issues[0]?.message || "Invalid route input",
        },
        { status: 400 },
      );
    }

    const body = parseRes.data;
    const domain = comp.domain;
    const name = comp.name;

    if (!domain) {
      return NextResponse.json(
        { success: false, error: "Competitor domain is required" },
        { status: 400 },
      );
    }

    // CASE 1: BATCH SITEMAP ROUTES ADDITION
    if (Array.isArray(body.routes) && body.routes.length > 0) {
      const addedPages: CompetitorPage[] = [];
      const globalPagesToSave: Array<{
        url: string;
        path: string;
        pageType?: string;
        discoveredVia?: string;
      }> = [];

      for (const route of body.routes) {
        const rawUrl = route.url || `https://${domain}${route.path || "/"}`;
        const validation = validateCompetitorUrl(rawUrl, domain);
        if (!validation.isValid) continue;

        const cleanPathSlug =
          validation.normalizedPath === "/" || !validation.normalizedPath
            ? "root"
            : validation.normalizedPath
                .replace(/^\//, "")
                .replace(/[^a-zA-Z0-9]/g, "_") || "root";
        const pageId = `page-${competitorId}-${cleanPathSlug}`;

        const pageItem: CompetitorPage = {
          id: pageId,
          competitorId,
          url: validation.normalizedUrl,
          path: validation.normalizedPath,
          pageType: (route.pageType ||
            validation.pageType) as CompetitorPage["pageType"],
          status: "active",
          discoveredVia: (route.discoveredVia ||
            "sitemap") as CompetitorPage["discoveredVia"],
          lastCrawledAt: new Date().toISOString(),
        };
        addedPages.push(pageItem);
        globalPagesToSave.push({
          url: pageItem.url,
          path: pageItem.path,
          pageType: pageItem.pageType,
          discoveredVia: pageItem.discoveredVia,
        });

        // Upsert to tenant competitorPages in PostgreSQL & Supabase PostgREST
        if (db) {
          try {
            await db
              .insert(schema.competitorPages)
              .values({
                id: pageItem.id,
                competitorId: pageItem.competitorId,
                url: pageItem.url,
                path: pageItem.path,
                pageType: pageItem.pageType,
                status: pageItem.status,
                discoveredVia: pageItem.discoveredVia,
                lastCrawledAt: new Date(),
              })
              .onConflictDoUpdate({
                target: schema.competitorPages.id,
                set: {
                  url: pageItem.url,
                  path: pageItem.path,
                  pageType: pageItem.pageType,
                  status: pageItem.status,
                },
              });
          } catch (dbErr) {
            console.warn("DB insert competitorPage batch notice:", dbErr);
          }
        }

        try {
          const supabase = (
            await import("@/lib/supabase/admin")
          ).getSupabaseAdmin();
          if (supabase) {
            await supabase.from("competitor_pages").upsert(
              {
                id: pageItem.id,
                competitor_id: pageItem.competitorId,
                url: pageItem.url,
                path: pageItem.path,
                page_type: pageItem.pageType,
                status: pageItem.status,
                discovered_via: pageItem.discoveredVia,
                last_crawled_at: new Date().toISOString(),
              },
              { onConflict: "id" },
            );
          }
        } catch (sbErr) {
          console.warn("Supabase insert competitorPage batch notice:", sbErr);
        }
      }

      // Persist to Global Radar Vault Data Moat
      await saveGlobalDomainPages(domain, globalPagesToSave);

      // Asynchronously trigger baseline crawls for all newly added routes
      const backgroundCrawl = (async () => {
        for (const p of addedPages) {
          try {
            await runCompetitorCrawl({
              competitorId,
              pageId: p.id,
              competitorName: name,
              domain,
              url: p.url,
              path: p.path,
              pageType: p.pageType,
            });
          } catch (e) {
            console.warn(`[Batch Crawl] Crawl notice for ${p.url}:`, e);
          }
        }
      })();

      safeWaitUntil(backgroundCrawl, `batch-crawl-${competitorId}`, 45000);

      return NextResponse.json({
        success: true,
        data: {
          pages: addedPages,
          count: addedPages.length,
          message: `Successfully added ${addedPages.length} routes. Baseline crawls scheduled.`,
        },
      });
    }

    // CASE 2: SINGLE URL ADDITION
    const { inputUrl } = body;
    if (!inputUrl) {
      return NextResponse.json(
        { success: false, error: "inputUrl or routes array is required" },
        { status: 400 },
      );
    }

    // 2. Validate that inputUrl strictly matches the competitor's domain and is safe from SSRF
    const validation = validateCompetitorUrl(inputUrl, domain);
    if (!validation.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: validation.errorMessage || `URL must belong to ${domain}`,
        },
        { status: 400 },
      );
    }

    const cleanPathSlug =
      validation.normalizedPath === "/" || !validation.normalizedPath
        ? "root"
        : validation.normalizedPath
            .replace(/^\//, "")
            .replace(/[^a-zA-Z0-9]/g, "_") || "root";
    const pageId = `page-${competitorId}-${cleanPathSlug}`;

    // 3. Execute initial baseline crawl to capture HTML & WebP screenshot in Supabase Storage
    const crawlResult = await runCompetitorCrawl({
      competitorId,
      pageId,
      competitorName: name,
      domain,
      url: validation.normalizedUrl,
      path: validation.normalizedPath,
      pageType: validation.pageType,
      forceScreenshot: true,
    });

    const newPage: CompetitorPage = {
      id: pageId,
      competitorId,
      url: validation.normalizedUrl,
      path: validation.normalizedPath,
      pageType: validation.pageType,
      status: "active",
      lastHash: crawlResult.sha256Hash,
      lastScreenshotUrl: crawlResult.screenshotUrl,
      lastCrawledAt: new Date().toISOString(),
      discoveredVia: (body.discoveredVia ||
        "manual") as CompetitorPage["discoveredVia"],
    };

    // 4. Save to Database if active
    if (db) {
      try {
        await db
          .insert(schema.competitorPages)
          .values({
            id: newPage.id,
            competitorId: newPage.competitorId,
            url: newPage.url,
            path: newPage.path,
            pageType: newPage.pageType,
            status: newPage.status,
            lastSnapshotHash: newPage.lastHash,
            lastScreenshotUrl: newPage.lastScreenshotUrl,
            discoveredVia: newPage.discoveredVia,
            lastCrawledAt: new Date(),
          })
          .onConflictDoUpdate({
            target: schema.competitorPages.id,
            set: {
              url: newPage.url,
              path: newPage.path,
              lastSnapshotHash: newPage.lastHash,
              lastScreenshotUrl: newPage.lastScreenshotUrl,
              lastCrawledAt: new Date(),
            },
          });
      } catch (dbErr) {
        console.warn("DB insert page failed:", dbErr);
      }
    }

    try {
      const supabase = (
        await import("@/lib/supabase/admin")
      ).getSupabaseAdmin();
      if (supabase) {
        await supabase.from("competitor_pages").upsert(
          {
            id: newPage.id,
            competitor_id: newPage.competitorId,
            url: newPage.url,
            path: newPage.path,
            page_type: newPage.pageType,
            status: newPage.status,
            last_snapshot_hash: newPage.lastHash || null,
            last_screenshot_url: newPage.lastScreenshotUrl || null,
            discovered_via: newPage.discoveredVia,
            last_crawled_at: new Date().toISOString(),
          },
          { onConflict: "id" },
        );
      }
    } catch (sbErr) {
      console.warn("Supabase insert single page notice:", sbErr);
    }

    // Save single route to Global Vault Data Moat
    await saveGlobalDomainPages(domain, [
      {
        url: newPage.url,
        path: newPage.path,
        pageType: newPage.pageType,
        discoveredVia: newPage.discoveredVia,
        lastSnapshotHash: newPage.lastHash,
        lastScreenshotUrl: newPage.lastScreenshotUrl,
      },
    ]);

    return NextResponse.json({
      success: true,
      data: {
        page: newPage,
        crawlResult,
      },
    });
  } catch (error: unknown) {
    return internalErrorResponse(error, "Failed to add competitor page");
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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
        {
          success: false,
          error: "Read-only access: viewers cannot delete competitor pages",
        },
        { status: 403 },
      );
    }

    const { id: competitorId } = await params;
    const { searchParams } = new URL(request.url);
    const pageId = searchParams.get("pageId");

    if (!pageId) {
      return NextResponse.json(
        { success: false, error: "pageId parameter missing" },
        { status: 400 },
      );
    }

    // IDOR Protection: Verify competitor belongs to current user's workspace
    const comp = await getCompetitorById(competitorId, session.user.orgId);
    if (!comp) {
      return NextResponse.json(
        { success: false, error: "Competitor not found in your workspace" },
        { status: 404 },
      );
    }

    if (db) {
      try {
        await db
          .delete(schema.competitorPages)
          .where(
            and(
              eq(schema.competitorPages.id, pageId),
              eq(schema.competitorPages.competitorId, competitorId),
            ),
          );
      } catch (err) {
        console.warn("DB delete page failed:", err);
      }
    }

    await recordAuditLog({
      orgId: session.user.orgId,
      userId: session.user.id,
      actorEmail: session.user.email,
      action: "page.deleted",
      targetType: "page",
      targetId: pageId,
      details: { competitorId, competitorName: comp.name },
    });

    return NextResponse.json({ success: true, message: "Page removed" });
  } catch (error: unknown) {
    return internalErrorResponse(error, "Failed to delete page");
  }
}
