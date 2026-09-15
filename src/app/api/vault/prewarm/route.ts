import { NextRequest, NextResponse } from "next/server";
import {
  addGlobalDomain,
  saveGlobalDomainPages,
  getLatestVaultScreenshot,
} from "@/lib/services/vault";
import { captureAndStoreScreenshot } from "@/lib/services/crawler/screenshot";
import { safeWaitUntil } from "@/lib/edge/wait-until";
import { normalizeDomain, isForbiddenHost } from "@/lib/utils/url-validator";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const rawDomain = body.domain;

    if (!rawDomain || typeof rawDomain !== "string") {
      return NextResponse.json(
        { success: false, error: "Domain is required" },
        { status: 400 },
      );
    }

    const cleanDomain = normalizeDomain(rawDomain);
    if (!cleanDomain || isForbiddenHost(cleanDomain)) {
      return NextResponse.json(
        { success: false, error: "Invalid domain" },
        { status: 400 },
      );
    }

    // 1. Check if domain already has a screenshot in the Global Radar Vault
    const existingScreenshot = await getLatestVaultScreenshot(cleanDomain);
    if (existingScreenshot) {
      return NextResponse.json({
        success: true,
        cached: true,
        screenshotUrl: existingScreenshot,
      });
    }

    // 2. Enroll into Global Radar Vault (Data Moat)
    await addGlobalDomain({
      domain: cleanDomain,
      name: body.name || cleanDomain,
      industry: body.industry || "Technology",
      isAdminTracked: true,
      status: "active",
      monitoringFrequency: "daily",
    });

    const targetUrl = `https://${cleanDomain}`;
    const cleanId = cleanDomain.replace(/[^a-zA-Z0-9]/g, "_");
    const vaultCompetitorId = `vault-${cleanId}`;
    const vaultPageId = `gpage-${cleanId}-root`;

    await saveGlobalDomainPages(cleanDomain, [
      {
        url: targetUrl,
        path: "/",
        pageType: "homepage",
        discoveredVia: "manual",
      },
    ]);

    // 3. Initiate immediate high-priority screenshot capture
    const capturePromise = (async () => {
      try {
        const uploadResult = await captureAndStoreScreenshot({
          url: targetUrl,
          competitorId: vaultCompetitorId,
          pageId: vaultPageId,
        });

        if (uploadResult?.url) {
          await saveGlobalDomainPages(cleanDomain, [
            {
              url: targetUrl,
              path: "/",
              pageType: "homepage",
              discoveredVia: "manual",
              lastScreenshotUrl: uploadResult.url,
            },
          ]);
        }
      } catch (err) {
        console.warn(
          `[Vault Prewarm] Background capture notice for ${cleanDomain}:`,
          err,
        );
      }
    })();

    safeWaitUntil(capturePromise, `vault-prewarm-${cleanDomain}`, 30000);

    return NextResponse.json({
      success: true,
      enrolled: true,
      message: `Prewarm initiated for ${cleanDomain}`,
    });
  } catch (error: any) {
    console.error("POST /api/vault/prewarm error:", error?.message);
    return NextResponse.json(
      { success: false, error: "Failed to prewarm domain" },
      { status: 500 },
    );
  }
}
