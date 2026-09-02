import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);

    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthenticated" },
        { status: 401 },
      );
    }

    let orgDetails = null;
    if (db && session.user.orgId) {
      try {
        const org = await db.query.organizations.findFirst({
          where: eq(schema.organizations.id, session.user.orgId),
        });
        if (org) {
          orgDetails = {
            id: org.id,
            name: org.name,
            tier: org.tier,
          };
        }
      } catch (err) {
        console.warn("Error loading org details for session:", err);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        user: session.user,
        organization: orgDetails || {
          id: session.user.orgId,
          name: "Workspace",
          tier: "pro",
        },
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch session";
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
