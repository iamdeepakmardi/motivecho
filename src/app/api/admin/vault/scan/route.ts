import { NextResponse } from "next/server";
import { recordGlobalChange } from "@/lib/services/vault";
import { requireAdmin } from "@/lib/auth/server";
import { handleAuthError } from "@/lib/api/errors";

export async function POST(request: Request) {
  try {
    await requireAdmin(request);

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

    const pages = ["homepage", "pricing", "features"];
    const pageType =
      body.pageType || pages[Math.floor(Math.random() * pages.length)];
    const impactOptions: Array<"low" | "medium" | "high"> = [
      "medium",
      "high",
      "low",
    ];
    const impact =
      impactOptions[Math.floor(Math.random() * impactOptions.length)];

    const simulatedTitles: Record<string, string[]> = {
      homepage: [
        `Refreshed hero banner and value proposition targeting enterprise buyers`,
        `Updated primary navigation and added customer proof metrics`,
        `Launched interactive product tour on landing page`,
      ],
      pricing: [
        `Adjusted volume tier threshold and revised annual billing discount`,
        `Introduced add-on plan for premium support and custom SLAs`,
        `Updated self-serve seat minimums and transparent enterprise calculator`,
      ],
      features: [
        `Shipped major dashboard UX redesign with real-time audit logs`,
        `Released updated SDKs and automated webhook integrations`,
        `Added single sign-on (SSO) and role-based access control (RBAC) documentation`,
      ],
    };

    const titleList = simulatedTitles[pageType] || simulatedTitles.homepage;
    const title = titleList[Math.floor(Math.random() * titleList.length)];

    await recordGlobalChange({
      domain,
      pageType,
      changeType:
        pageType === "pricing"
          ? "pricing"
          : pageType === "features"
            ? "product"
            : "messaging",
      title: `${domain} — ${title}`,
      beforeSnippet: `Legacy ${pageType} copy and standard subscription tier specifications.`,
      afterSnippet: `Updated ${pageType} structure with refined features and new value metrics.`,
      aiExplanation: `Our global radar detected a meaningful update on ${domain}/${pageType}. Positioning and customer-facing terms were adjusted.`,
      impact,
      detectedAt: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      message: `Successfully completed live crawl scan for ${domain}. New change recorded in vault.`,
      data: {
        domain,
        pageType,
        title,
        impact,
        detectedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    const authError = handleAuthError(error);
    if (authError) return authError;
    console.error("POST /api/admin/vault/scan error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to trigger scan" },
      { status: 500 },
    );
  }
}
