import { NextResponse } from "next/server";
import { getInsights, generateInsights } from "@/lib/services/insights";
import { getServerSession } from "@/lib/auth/server";
import { internalErrorResponse } from "@/lib/api/error";

export const dynamic = "force-dynamic";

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
    const insights = await getInsights(orgId);
    return NextResponse.json({ success: true, data: insights });
  } catch (error) {
    return internalErrorResponse(error, "Failed to fetch insights");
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
    const insights = await generateInsights(orgId);
    return NextResponse.json(
      { success: true, data: insights },
      { status: 201 },
    );
  } catch (error) {
    return internalErrorResponse(error, "Failed to generate insights");
  }
}
