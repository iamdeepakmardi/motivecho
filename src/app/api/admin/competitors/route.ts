import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { desc, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/server";
import { safeIsoString } from "@/lib/utils";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    const database = db;
    if (database) {
      const allCompetitors = await database.query.competitors.findMany({
        orderBy: [desc(schema.competitors.createdAt)],
      });

      const competitorsWithPages = await Promise.all(
        allCompetitors.map(async (c) => {
          const pages = await database.query.competitorPages.findMany({
            where: eq(schema.competitorPages.competitorId, c.id),
          });
          const monitoringJob = await database.query.monitoringJobs.findFirst({
            where: eq(schema.monitoringJobs.competitorId, c.id),
          });

          return {
            id: c.id,
            orgId: c.orgId,
            name: c.name,
            domain: c.domain,
            logoUrl: c.logoUrl,
            industry: c.industry,
            monitoringFrequency: c.monitoringFrequency,
            status: c.status,
            riskScore: c.riskScore,
            changesCount: c.changesCount,
            highImpactChangesCount: c.highImpactChangesCount,
            lastChangeAt: safeIsoString(c.lastChangeAt),
            createdAt: safeIsoString(c.createdAt),
            pagesCount: pages.length,
            nextScanAt: monitoringJob
              ? safeIsoString(monitoringJob.nextScanAt)
              : null,
          };
        }),
      );

      return NextResponse.json({
        success: true,
        data: competitorsWithPages,
      });
    }

    return NextResponse.json({
      success: true,
      data: [],
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to fetch global competitors";
    const status =
      message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
