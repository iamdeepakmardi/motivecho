import { NextResponse } from "next/server";
import { recordGlobalChange, addGlobalDomain } from "@/lib/services/vault";
import { db, schema } from "@/lib/db";

const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET || "";

function isAuthorized(request: Request): boolean {
  if (process.env.NODE_ENV === "production" && !INTERNAL_API_SECRET) {
    console.error(
      "[InternalVault] INTERNAL_API_SECRET not configured in production.",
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

/**
 * POST /api/internal/vault
 *
 * Internal endpoint for the Cloudflare Crawler Worker to write
 * detected changes, page snapshots, and domain telemetry directly into
 * the global radar vault.
 */
export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  try {
    const body = await request.json();

    const domain = (body.domain || "")
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "")
      .toLowerCase();
    if (!domain) {
      return NextResponse.json(
        { success: false, error: "domain is required" },
        { status: 400 },
      );
    }

    // 1. Ensure domain exists in global registry (defaulting to non-admin-tracked for tenant competitors)
    if (body.domainName) {
      await addGlobalDomain({
        domain,
        name: body.domainName,
        industry: body.industry || "Technology",
        isAdminTracked: body.isAdminTracked ?? false,
      });
    }

    // 2. Persist global change timeline item
    if (body.type === "change" && body.change) {
      const c = body.change;
      await recordGlobalChange({
        id: c.id,
        domain: domain,
        pageType: c.pageType || "homepage",
        changeType: c.type || c.changeType || "messaging",
        title: c.title,
        beforeSnippet: c.before || c.beforeSnippet || null,
        afterSnippet: c.after || c.afterSnippet || null,
        beforeScreenshotUrl: c.beforeScreenshotUrl || null,
        afterScreenshotUrl: c.afterScreenshotUrl || null,
        aiExplanation:
          c.aiExplanation || "Automated change detected by crawler.",
        impact: c.impact || "medium",
        detectedAt: c.detectedAt || new Date().toISOString(),
      });
    }

    // 3. Persist global snapshot
    if (body.type === "snapshot" && body.snapshot && db) {
      try {
        const s = body.snapshot;
        await db.insert(schema.globalSnapshots).values({
          id:
            s.id ||
            `gsnap-${Date.now()}-${domain.replace(/[^a-zA-Z0-9]/g, "_")}`,
          domain,
          pageType: s.pageType || "homepage",
          url: s.url || `https://${domain}`,
          rawHtmlHash: s.rawHtmlHash || "",
          screenshotUrl: s.screenshotUrl || null,
          textSnippet: s.textSnippet || null,
          scannedAt: new Date(s.scannedAt || Date.now()),
        });
      } catch (snapErr) {
        console.warn("[InternalVault] Snapshot DB write error:", snapErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Persisted ${body.type || "record"} to global Radar Vault for ${domain}`,
    });
  } catch (error) {
    console.error("POST /api/internal/vault error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to persist to vault" },
      { status: 500 },
    );
  }
}
