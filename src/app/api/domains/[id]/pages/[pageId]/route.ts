import { NextResponse } from "next/server";
import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import {
  promoteVaultPageToMonitored,
  demoteMonitoredPageToVault,
} from "@/lib/services/pages";

export const dynamic = "force-dynamic";

/**
 * POST /api/domains/[id]/pages/[pageId]
 * Promotes a Radar Vault catalog page to an actively monitored surface.
 * Enforces per-competitor surface quota (10 max).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; pageId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profile = await getUserProfile(user.id, user.email);
  if (profile?.subscriptionStatus !== "active") {
    return NextResponse.json(
      {
        error:
          "Active subscription required. Please subscribe to Pro to monitor surfaces.",
        code: "SUBSCRIPTION_REQUIRED",
      },
      { status: 403 },
    );
  }

  const { pageId } = await params;

  try {
    const result = await promoteVaultPageToMonitored(pageId, user.id);
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("[API promote page] Error:", error);
    const isQuota =
      error.message?.includes("quota") || error.message?.includes("limit");
    return NextResponse.json(
      {
        error: error.message || "Failed to promote page to monitored surface",
        code: isQuota ? "SURFACE_LIMIT_REACHED" : "PROMOTION_FAILED",
      },
      { status: isQuota ? 400 : 500 },
    );
  }
}

/**
 * DELETE /api/domains/[id]/pages/[pageId]
 * Demotes an actively monitored surface back to the Radar Vault catalog.
 * Preserves all historical snapshots and diffs.
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; pageId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { pageId } = await params;

  try {
    const result = await demoteMonitoredPageToVault(pageId, user.id);
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("[API demote page] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to demote page to Vault catalog" },
      { status: 400 },
    );
  }
}
