/**
 * scripts/migrate-to-shared-vault.ts
 *
 * Migration script to backfill existing tenant-coupled data into the
 * Shared Vault Architecture (Global Domain Crawl Pool).
 *
 * Backfills:
 * - competitors -> vault_domains + user_tracked_competitors
 * - competitor_pages -> vault_pages
 * - snapshots -> vault_snapshots
 * - changes -> user_snapshot_analyses
 *
 * Idempotent: safe to run multiple times without duplicating rows.
 */

import { db, schema } from "../src/lib/db";
import { normalizeDomain } from "../src/lib/utils/url-validator";
import { eq, inArray } from "drizzle-orm";

export async function runSharedVaultMigration() {
  console.log("🚀 Starting Shared Vault Architecture Backfill Migration...");

  if (!db) {
    console.warn("⚠️ Database client unavailable. Migration aborted.");
    return { success: false, reason: "No database connection" };
  }

  // 1. Fetch all existing competitors
  const competitorsList = await db.query.competitors.findMany();
  console.log(`📦 Found ${competitorsList.length} existing competitors to migrate.`);

  let migratedDomainsCount = 0;
  let migratedPagesCount = 0;
  let migratedSnapshotsCount = 0;
  let migratedTrackersCount = 0;
  let migratedAnalysesCount = 0;

  // Domain map: canonicalDomain -> vaultDomainId
  const domainToVaultId = new Map<string, string>();

  // 2. Backfill vault_domains
  for (const comp of competitorsList) {
    const canonical = normalizeDomain(comp.domain);
    if (!canonical) continue;

    let vaultDomainId = domainToVaultId.get(canonical);
    if (!vaultDomainId) {
      vaultDomainId = `vdom_${canonical.replace(/[^a-zA-Z0-9]/g, "_")}`;
      domainToVaultId.set(canonical, vaultDomainId);

      await db
        .insert(schema.vaultDomains)
        .values({
          id: vaultDomainId,
          canonicalDomain: canonical,
          name: comp.name || canonical,
          industry: comp.industry || "Technology",
          logoUrl: comp.logoUrl,
          crawlStatus: comp.status === "paused" ? "frozen" : "active",
          firstSeenAt: comp.createdAt || new Date(),
          createdAt: comp.createdAt || new Date(),
          updatedAt: comp.updatedAt || new Date(),
        })
        .onConflictDoNothing();

      migratedDomainsCount++;
    }

    // 3. Backfill user_tracked_competitors
    // Find a user associated with this org
    const orgUser = comp.orgId
      ? await db.query.users.findFirst({
          where: eq(schema.users.orgId, comp.orgId),
        })
      : null;

    const userId = orgUser?.id || "system-migration-user";
    const trackerId = `utc_${comp.id}`;

    await db
      .insert(schema.userTrackedCompetitors)
      .values({
        id: trackerId,
        userId,
        orgId: comp.orgId || "default-org",
        vaultDomainId,
        customName: comp.name,
        trackedPageTypes: ["homepage"],
        monitoringFrequency: comp.monitoringFrequency || "daily",
        addedAt: comp.createdAt || new Date(),
        createdAt: comp.createdAt || new Date(),
        updatedAt: comp.updatedAt || new Date(),
      })
      .onConflictDoNothing();

    migratedTrackersCount++;

    // 4. Backfill competitor_pages -> vault_pages
    const pages = await db.query.competitorPages.findMany({
      where: eq(schema.competitorPages.competitorId, comp.id),
    });

    for (const p of pages) {
      const pageType = (p.pageType || "homepage") as any;
      const vaultPageId = `vpage_${canonical.replace(/[^a-zA-Z0-9]/g, "_")}_${pageType}`;

      await db
        .insert(schema.vaultPages)
        .values({
          id: vaultPageId,
          vaultDomainId,
          pageType,
          sourceUrl: p.url,
          path: p.path || "/",
          crawlFrequency: comp.monitoringFrequency || "daily",
          lastCrawledAt: p.lastCrawledAt,
          lastCrawlStatus: p.lastScreenshotUrl ? "completed" : "pending",
          lastSnapshotHash: p.lastSnapshotHash,
          lastScreenshotUrl: p.lastScreenshotUrl,
          createdAt: p.createdAt || new Date(),
          updatedAt: new Date(),
        })
        .onConflictDoNothing();

      migratedPagesCount++;

      // 5. Backfill snapshots -> vault_snapshots
      const pageSnapshots = await db.query.snapshots.findMany({
        where: eq(schema.snapshots.competitorPageId, p.id),
      });

      for (const snap of pageSnapshots) {
        const vaultSnapId = `vsnap_${snap.id}`;

        await db
          .insert(schema.vaultSnapshots)
          .values({
            id: vaultSnapId,
            vaultPageId,
            timestamp: snap.createdAt || new Date(),
            screenshotUrl: snap.storageUrlScreenshot,
            storageUrlHtml: snap.storageUrlHtml,
            rawHtmlHash: snap.rawHtmlHash,
            cleanTextHash: snap.cleanTextHash,
            extractedText: snap.textContentSnippet,
            createdAt: snap.createdAt || new Date(),
          })
          .onConflictDoNothing();

        migratedSnapshotsCount++;

        // 6. Backfill changes associated with this snapshot -> user_snapshot_analyses
        const snapChanges = await db.query.changes.findMany({
          where: eq(schema.changes.snapshotId, snap.id),
        });

        for (const ch of snapChanges) {
          await db
            .insert(schema.userSnapshotAnalyses)
            .values({
              id: `usa_${ch.id}`,
              userId,
              orgId: comp.orgId || "default-org",
              vaultSnapshotId: vaultSnapId,
              vaultDomainId,
              aiExplanation: ch.aiExplanation || "Archived change analysis",
              whyItMatters: ch.whyItMatters || "",
              competitiveImplication: ch.competitiveImplication || "",
              recommendedAction: ch.recommendedAction || "",
              threatScore: ch.threatScore ?? 50,
              salesCounterScript: ch.salesCounterScript,
              counterMove: ch.counterMove,
              motiveDecoded: ch.motiveDecoded,
              createdAt: ch.detectedAt || new Date(),
              updatedAt: new Date(),
            })
            .onConflictDoNothing();

          migratedAnalysesCount++;
        }
      }
    }
  }

  console.log("✅ Shared Vault Migration Complete!");
  console.log(`- Canonical Vault Domains: ${migratedDomainsCount}`);
  console.log(`- User Tracked Links: ${migratedTrackersCount}`);
  console.log(`- Canonical Vault Pages: ${migratedPagesCount}`);
  console.log(`- Shared Snapshots: ${migratedSnapshotsCount}`);
  console.log(`- Private User Analyses: ${migratedAnalysesCount}`);

  return {
    success: true,
    stats: {
      migratedDomainsCount,
      migratedTrackersCount,
      migratedPagesCount,
      migratedSnapshotsCount,
      migratedAnalysesCount,
    },
  };
}

// Run directly if executed as a CLI script
if (require.main === module) {
  runSharedVaultMigration()
    .then((res) => {
      console.log("Result:", res);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}
