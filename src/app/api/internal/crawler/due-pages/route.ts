import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { lte, eq, and } from "drizzle-orm";
import { addChange } from "@/lib/services/changes";
import { recordGlobalChange } from "@/lib/services/vault";
import { sendHighImpactAlertEmail } from "@/lib/services/email/resend";
import { Change } from "@/lib/mock-data/types";

export const dynamic = "force-dynamic";

const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET || "";

/** Validates the Worker's bearer token */
function isAuthorized(request: Request): boolean {
  if (process.env.NODE_ENV === "production" && !INTERNAL_API_SECRET) {
    console.error(
      "[Crawler Internal] INTERNAL_API_SECRET not set in production.",
    );
    return false;
  }
  if (!INTERNAL_API_SECRET) return process.env.NODE_ENV !== "production";
  const authHeader = request.headers.get("Authorization");
  const xSecret = request.headers.get("x-internal-secret");
  return (
    authHeader === `Bearer ${INTERNAL_API_SECRET}` ||
    xSecret === INTERNAL_API_SECRET
  );
}

function getNextScanDate(frequency: string): Date {
  const now = Date.now();
  switch (frequency) {
    case "hourly":
      return new Date(now + 60 * 60 * 1000);
    case "weekly":
      return new Date(now + 7 * 24 * 60 * 60 * 1000);
    case "daily":
    default:
      return new Date(now + 24 * 60 * 60 * 1000);
  }
}

/**
 * GET /api/internal/crawler/due-pages
 *
 * Returns all competitor pages that are due for a crawl (nextScanAt <= now, status active).
 * Also supports:
 *   ?previousSnapshot=1&pageId=<id> — returns the previous snapshot text for a page
 */
export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  const { searchParams } = new URL(request.url);

  // Fetch previous snapshot for a specific page
  if (searchParams.get("previousSnapshot") === "1") {
    const pageId = searchParams.get("pageId");
    const domainParam = searchParams.get("domain");
    if (!pageId && !domainParam) {
      return NextResponse.json(
        { success: false, error: "pageId or domain required" },
        { status: 400 },
      );
    }

    if (!db) {
      return NextResponse.json({ success: true, data: null });
    }

    // 1. Check if this is explicitly a global Radar Vault domain snapshot request
    const isExplicitGlobal = searchParams.get("isGlobal") === "1";
    const isGlobal =
      isExplicitGlobal ||
      (pageId
        ? pageId.startsWith("gpage-") || pageId.startsWith("vault-")
        : Boolean(domainParam));

    if (isGlobal) {
      try {
        const cleanDomain = (
          domainParam ||
          (pageId
            ? pageId
                .replace(/^gpage-/, "")
                .replace(/-root$/, "")
                .replace(/_/g, ".")
            : "")
        ).toLowerCase();

        const globalSnap = await db.query.globalSnapshots.findFirst({
          where: eq(schema.globalSnapshots.domain, cleanDomain),
          orderBy: (snapshots, { desc }) => [desc(snapshots.scannedAt)],
        });

        return NextResponse.json({
          success: true,
          data: globalSnap
            ? {
                id: globalSnap.id,
                text: globalSnap.textSnippet || "",
                screenshotUrl: globalSnap.screenshotUrl || null,
              }
            : null,
        });
      } catch (err) {
        console.error("GET due-pages global previousSnapshot error:", err);
        return NextResponse.json({ success: true, data: null });
      }
    }

    // 2. Tenant competitor page snapshot request
    if (!pageId) {
      return NextResponse.json(
        { success: false, error: "pageId is required for tenant snapshots" },
        { status: 400 },
      );
    }

    try {
      const snap = await db.query.snapshots.findFirst({
        where: eq(schema.snapshots.competitorPageId, pageId),
        orderBy: (snapshots, { desc }) => [desc(snapshots.createdAt)],
      });

      return NextResponse.json({
        success: true,
        data: snap
          ? {
              id: snap.id,
              text: snap.textContentSnippet || "",
              screenshotUrl: snap.storageUrlScreenshot || null,
            }
          : null,
      });
    } catch (err) {
      console.error("GET due-pages previousSnapshot error:", err);
      return NextResponse.json({ success: true, data: null });
    }
  }

  // Normal path: return due pages
  if (!db) {
    return NextResponse.json({ success: true, data: [] });
  }

  try {
    const now = new Date();
    const pages: Array<{
      pageId: string;
      competitorId: string;
      competitorName: string;
      domain: string;
      url: string;
      pageType: string;
      requiresBrowser: boolean;
      previousHash: string | null;
      monitoringFrequency: string;
    }> = [];

    // 1. Get active monitoring jobs where nextScanAt <= now
    const dueJobs = await db.query.monitoringJobs.findMany({
      where: and(
        eq(schema.monitoringJobs.status, "active"),
        lte(schema.monitoringJobs.nextScanAt, now),
      ),
      limit: 50,
    });

    if (dueJobs.length > 0) {
      const competitorIds = dueJobs.map((j) => j.competitorId);

      for (const competitorId of competitorIds) {
        const competitor = await db.query.competitors.findFirst({
          where: eq(schema.competitors.id, competitorId),
        });

        if (!competitor || competitor.status !== "active") {
          // Self-heal: paused/inactive competitor job selected. Sync status and defer schedule
          await db
            .update(schema.monitoringJobs)
            .set({
              status: competitor ? competitor.status : "paused",
              nextScanAt: new Date(Date.now() + 24 * 3600 * 1000),
            })
            .where(eq(schema.monitoringJobs.competitorId, competitorId))
            .catch(() => {});
          continue;
        }

        const competitorPages = await db.query.competitorPages.findMany({
          where: and(
            eq(schema.competitorPages.competitorId, competitorId),
            eq(schema.competitorPages.status, "active"),
          ),
        });

        for (const page of competitorPages) {
          pages.push({
            pageId: page.id,
            competitorId: competitor.id,
            competitorName: competitor.name,
            domain: competitor.domain,
            url: page.url,
            pageType: page.pageType,
            requiresBrowser: page.requiresBrowser,
            previousHash: page.lastSnapshotHash,
            monitoringFrequency: competitor.monitoringFrequency,
          });
        }
      }
    }

    // 2. Query 24/7 Global Radar Vault domains due for background crawling (never blocked by 0 tenant jobs)
    try {
      const dueGlobalDomains = await db.query.globalDomains.findMany({
        where: and(
          eq(schema.globalDomains.status, "active"),
          lte(schema.globalDomains.nextScanAt, now),
        ),
        limit: 20,
      });

      for (const gd of dueGlobalDomains) {
        const cleanDom = gd.domain.toLowerCase();

        // Query any registered global pages for this domain
        let gPages: Array<typeof schema.globalDomainPages.$inferSelect> = [];
        try {
          gPages = await db.query.globalDomainPages.findMany({
            where: and(
              eq(schema.globalDomainPages.domain, cleanDom),
              eq(schema.globalDomainPages.status, "active"),
            ),
          });
        } catch {}

        if (gPages.length > 0) {
          for (const gp of gPages) {
            pages.push({
              pageId: gp.id,
              competitorId: `vault-${cleanDom.replace(/[^a-zA-Z0-9]/g, "_")}`,
              competitorName: gd.name,
              domain: cleanDom,
              url: gp.url,
              pageType: gp.pageType,
              requiresBrowser: false,
              previousHash: gp.lastSnapshotHash || null,
              monitoringFrequency: gd.monitoringFrequency || "daily",
            });
          }
        } else {
          // Default to root homepage if no sub-routes registered yet
          const latestSnap = await db.query.globalSnapshots.findFirst({
            where: eq(schema.globalSnapshots.domain, cleanDom),
            orderBy: (snapshots, { desc }) => [desc(snapshots.scannedAt)],
          });

          pages.push({
            pageId: `gpage-${cleanDom.replace(/[^a-zA-Z0-9]/g, "_")}-root`,
            competitorId: `vault-${cleanDom.replace(/[^a-zA-Z0-9]/g, "_")}`,
            competitorName: gd.name,
            domain: cleanDom,
            url: `https://${cleanDom}`,
            pageType: "homepage",
            requiresBrowser: false,
            previousHash: latestSnap?.rawHtmlHash || null,
            monitoringFrequency: gd.monitoringFrequency || "daily",
          });
        }

        // Advance nextScanAt immediately to avoid thundering herd / duplicate enqueuing
        const nextDate = getNextScanDate(gd.monitoringFrequency || "daily");
        await db
          .update(schema.globalDomains)
          .set({ nextScanAt: nextDate, lastScannedAt: now })
          .where(eq(schema.globalDomains.domain, gd.domain));
      }
    } catch (gdErr) {
      console.warn("[DuePages] Notice querying global domains:", gdErr);
    }

    return NextResponse.json({ success: true, data: pages });
  } catch (error) {
    console.error("GET /api/internal/crawler/due-pages error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch due pages" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/internal/crawler/due-pages
 *
 * Handles two types of payloads from the diff-ai-queue Worker consumer:
 *   type: "change" — persists a detected Change + Alert record
 *   type: "email"  — sends a high-impact email alert
 */
export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  try {
    const body = (await request.json()) as {
      type?: "change" | "email" | "snapshot";
      change?: Change;
      snapshot?: {
        id?: string;
        competitorPageId: string;
        rawHtmlHash: string;
        cleanTextHash?: string;
        storageUrlHtml?: string | null;
        storageUrlScreenshot?: string | null;
        textContentSnippet?: string | null;
        createdAt?: string;
        hasChange?: boolean;
        durationMs?: number;
        usedBrowser?: boolean;
      };
      competitorId?: string;
      competitorName?: string;
      competitorDomain?: string;
      changeTitle?: string;
      changeType?: string;
      impact?: string;
      aiExplanation?: string;
      whyItMatters?: string;
      recommendedAction?: string;
    };

    if (body.type === "snapshot" && body.snapshot) {
      if (!db) {
        return NextResponse.json({ success: true });
      }

      const snap = body.snapshot;
      const snapshotId =
        snap.id || `snap-${Date.now()}-${snap.competitorPageId}`;

      try {
        await db.insert(schema.snapshots).values({
          id: snapshotId,
          competitorPageId: snap.competitorPageId,
          rawHtmlHash: snap.rawHtmlHash || "",
          cleanTextHash: snap.cleanTextHash || snap.rawHtmlHash || "",
          storageUrlHtml: snap.storageUrlHtml || null,
          storageUrlScreenshot: snap.storageUrlScreenshot || null,
          textContentSnippet: snap.textContentSnippet || null,
          createdAt: snap.createdAt ? new Date(snap.createdAt) : new Date(),
        });

        // Record crawl run telemetry for scheduled queue scans
        await db
          .insert(schema.crawlRuns)
          .values({
            id: `run-${Date.now()}-${snap.competitorPageId}`,
            competitorPageId: snap.competitorPageId,
            status: snap.hasChange ? "completed" : "no_change",
            httpStatus: 200,
            executionDurationMs: snap.durationMs || 0,
            usedBrowserRendering: Boolean(snap.usedBrowser),
            storageHtmlKey: snap.storageUrlHtml || undefined,
            storageScreenshotKey: snap.storageUrlScreenshot || undefined,
            startedAt: new Date(),
            completedAt: new Date(),
          })
          .catch((runErr) =>
            console.warn("[DuePages] crawlRun insert notice:", runErr),
          );

        return NextResponse.json({ success: true, id: snapshotId });
      } catch (snapErr) {
        console.error("[DuePages] Failed to persist tenant snapshot:", snapErr);
        return NextResponse.json(
          { success: false, error: "Failed to persist snapshot" },
          { status: 500 },
        );
      }
    }

    if (body.type === "change" && body.change) {
      // If this change belongs to a 24/7 Global Vault domain, persist to global timeline
      if (body.change.competitorId?.startsWith("vault-")) {
        const cleanDomain = (
          body.competitorDomain ||
          body.change.competitorId.replace(/^vault-/, "").replace(/_/g, ".")
        ).toLowerCase();

        try {
          await recordGlobalChange({
            id: body.change.id,
            domain: cleanDomain,
            pageType: (body.change as any).pageType || "homepage",
            changeType: body.change.type || "messaging",
            title: body.change.title,
            beforeSnippet: body.change.before || null,
            afterSnippet: body.change.after || null,
            beforeScreenshotUrl: body.change.beforeScreenshotUrl || null,
            afterScreenshotUrl: body.change.afterScreenshotUrl || null,
            aiExplanation:
              body.change.aiExplanation ||
              "Automated change detected by crawler.",
            impact: body.change.impact || "medium",
            detectedAt: body.change.detectedAt || new Date().toISOString(),
          });
        } catch (vaultErr) {
          console.warn(
            "[DuePages] Global vault change persistence notice:",
            vaultErr,
          );
        }

        return NextResponse.json({ success: true });
      }

      await addChange(body.change);

      // Also create an alert record scoped to the competitor's org
      if (db) {
        try {
          const comp = await db.query.competitors.findFirst({
            where: eq(schema.competitors.id, body.change.competitorId),
          });
          const orgId =
            comp?.orgId || process.env.DEFAULT_ORG_ID || "default-org";

          await db.insert(schema.alerts).values({
            id: `alert-${body.change.id}`,
            orgId,
            changeId: body.change.id,
            competitorId: body.change.competitorId,
            title: body.change.title,
            impact: body.change.impact,
            read: false,
            dismissed: false,
            sentEmail: false,
            createdAt: new Date(),
          });

          // Update monitoring job schedule
          if (comp) {
            await db
              .update(schema.monitoringJobs)
              .set({
                lastScanAt: new Date(),
                nextScanAt: getNextScanDate(comp.monitoringFrequency),
              })
              .where(eq(schema.monitoringJobs.competitorId, comp.id));
          }
        } catch (dbErr) {
          console.warn("Alert insert/schedule update failed:", dbErr);
        }
      }

      return NextResponse.json({ success: true });
    }

    if (body.type === "email") {
      // Fetch recipients scoped to the org that owns this competitor
      const recipients: string[] = [];
      if (db) {
        try {
          let orgId = (body as { orgId?: string }).orgId;

          // Fallback: resolve orgId from competitorId
          if (!orgId && body.competitorId) {
            const comp = await db.query.competitors.findFirst({
              where: eq(schema.competitors.id, body.competitorId),
              columns: { orgId: true },
            });
            orgId = comp?.orgId ?? undefined;
          }

          if (orgId) {
            const orgUsers = await db.query.users.findMany({
              where: eq(schema.users.orgId, orgId),
              columns: { id: true, email: true },
            });
            const userIds = orgUsers.map((u) => u.id);
            if (userIds.length > 0) {
              const settings =
                await db.query.userNotificationSettings.findMany();
              const eligibleSettings = settings.filter(
                (s) => s.highImpactEmail && userIds.includes(s.userId),
              );
              for (const s of eligibleSettings) {
                const user = orgUsers.find((u) => u.id === s.userId);
                if (user?.email) recipients.push(user.email);
              }
            }
          }
        } catch (err) {
          console.warn("Could not fetch email recipients:", err);
        }
      }

      const fallbackEmail = process.env.ALERT_EMAIL || "";
      const toList =
        recipients.length > 0
          ? recipients
          : fallbackEmail
            ? [fallbackEmail]
            : [];

      for (const to of toList) {
        await sendHighImpactAlertEmail({
          to,
          competitorName: body.competitorName || "Competitor",
          competitorDomain: body.competitorDomain || "",
          changeTitle: body.changeTitle || "High Impact Change Detected",
          changeType: body.changeType || "content",
          impact: body.impact || "high",
          aiExplanation: body.aiExplanation || "",
          whyItMatters: body.whyItMatters || "",
          recommendedAction: body.recommendedAction || "",
          changeUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com"}/app/changes`,
          unsubscribeUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com"}/app/settings?tab=notifications`,
        });
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json(
      { success: false, error: "Unknown type" },
      { status: 400 },
    );
  } catch (error) {
    console.error("POST /api/internal/crawler/due-pages error:", error);
    return NextResponse.json(
      { success: false, error: "Internal error" },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/internal/crawler/due-pages
 * Called after a no-change crawl to update timestamps without creating a change record.
 */
export async function PATCH(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  try {
    const body = (await request.json()) as {
      pageId: string;
      currentHash: string;
      hasChange: boolean;
      screenshotUrl?: string;
      durationMs?: number;
    };

    if (db && body.pageId) {
      try {
        if (body.pageId.startsWith("gpage-")) {
          const cleanDomain = body.pageId
            .replace(/^gpage-/, "")
            .replace(/-[^-]+$/, "")
            .replace(/_/g, ".")
            .toLowerCase();

          await db
            .update(schema.globalDomains)
            .set({
              lastScannedAt: new Date(),
              nextScanAt: getNextScanDate("daily"),
            })
            .where(eq(schema.globalDomains.domain, cleanDomain));

          await db
            .update(schema.globalDomainPages)
            .set({
              lastCrawledAt: new Date(),
              lastSnapshotHash: body.currentHash,
              lastScreenshotUrl: body.screenshotUrl || undefined,
            })
            .where(eq(schema.globalDomainPages.id, body.pageId))
            .catch(() => {});

          return NextResponse.json({ success: true });
        }

        const page = await db.query.competitorPages.findFirst({
          where: eq(schema.competitorPages.id, body.pageId),
        });

        const updateFields: Record<string, any> = {
          lastCrawledAt: new Date(),
          lastSnapshotHash: body.currentHash,
        };
        if (body.screenshotUrl) {
          updateFields.lastScreenshotUrl = body.screenshotUrl;
        }

        await db
          .update(schema.competitorPages)
          .set(updateFields)
          .where(eq(schema.competitorPages.id, body.pageId));

        if (page) {
          const comp = await db.query.competitors.findFirst({
            where: eq(schema.competitors.id, page.competitorId),
          });

          if (comp) {
            await db
              .update(schema.monitoringJobs)
              .set({
                lastScanAt: new Date(),
                nextScanAt: getNextScanDate(comp.monitoringFrequency),
              })
              .where(eq(schema.monitoringJobs.competitorId, comp.id));
          }
        }
      } catch (err) {
        console.warn("Page timestamp update failed:", err);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PATCH /api/internal/crawler/due-pages error:", error);
    return NextResponse.json(
      { success: false, error: "Internal error" },
      { status: 500 },
    );
  }
}
