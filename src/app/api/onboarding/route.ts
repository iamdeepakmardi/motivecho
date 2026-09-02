import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { getServerSession } from "@/lib/auth/server";
import { createCompetitor } from "@/lib/services/competitors";

const onboardingSchema = z.object({
  companyName: z.string().min(2, "Company name is required"),
  industry: z.string().min(2, "Industry is required"),
  competitors: z
    .array(
      z.object({
        name: z.string().min(1),
        domain: z.string().min(3),
      }),
    )
    .min(1, "Select at least one competitor"),
});

export async function POST(request: Request) {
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
        { success: false, error: "Read-only access" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid input",
        },
        { status: 400 },
      );
    }

    const { companyName, industry, competitors } = parsed.data;

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database unavailable" },
        { status: 503 },
      );
    }

    // Update organization profile
    await db
      .update(schema.organizations)
      .set({
        name: companyName,
        industry,
        onboardingCompleted: true,
        updatedAt: new Date(),
      })
      .where(eq(schema.organizations.id, session.user.orgId));

    // Add selected competitors
    const createdCompetitors = [];
    for (const comp of competitors) {
      const domain = comp.domain
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "")
        .toLowerCase();

      const created = await createCompetitor(
        {
          name: comp.name,
          domain,
          industry,
          monitoringFrequency: "daily",
        },
        session.user.orgId,
      );
      createdCompetitors.push(created);
    }

    return NextResponse.json({
      success: true,
      message: "Onboarding completed",
      data: {
        competitors: createdCompetitors,
      },
    });
  } catch (error) {
    console.error("POST /api/onboarding error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to complete onboarding" },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (!db) {
      return NextResponse.json({
        success: true,
        data: { onboardingCompleted: true },
      });
    }

    const org = await db.query.organizations.findFirst({
      where: eq(schema.organizations.id, session.user.orgId),
      columns: { onboardingCompleted: true, name: true, industry: true },
    });

    return NextResponse.json({
      success: true,
      data: {
        onboardingCompleted: org?.onboardingCompleted ?? false,
        companyName: org?.name,
        industry: org?.industry,
      },
    });
  } catch (error) {
    console.error("GET /api/onboarding error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch onboarding status" },
      { status: 500 },
    );
  }
}
