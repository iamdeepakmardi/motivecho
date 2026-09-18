import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { untrackDomainForUser } from "@/lib/services/domain";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: domainId } = await params;

  try {
    const result = await untrackDomainForUser(user.id, domainId);
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("[API domains/untrack] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to untrack domain" },
      { status: 400 },
    );
  }
}
