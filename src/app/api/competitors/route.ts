import { NextResponse } from "next/server";
import { getCompetitors, createCompetitor } from "@/lib/services/competitors";
import { getServerSession } from "@/lib/auth/server";
import { enforceRateLimit } from "@/lib/security/rate-limiter";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);
    const orgId = session?.user?.orgId || "default-org";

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
    const orgId = session?.user?.orgId || "default-org";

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

    const body = await request.json();
    if (!body.name || !body.domain || !body.industry) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 },
      );
    }

    const competitor = await createCompetitor(
      {
        name: body.name,
        domain: body.domain,
        industry: body.industry,
        monitoringFrequency: body.monitoringFrequency,
      },
      orgId,
    );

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
